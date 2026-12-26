import { readFileSync } from "node:fs";
import initSqlJs, { type Database } from "sql.js";
import { beforeAll, describe, expect, test } from "vitest";
import { runClaim } from "../shared/checkRounds";
import { TOPICS, sentenceFor, sqlFor, type TopicId } from "../shared/claims";
import { loadDataset } from "../shared/dataset";
import { juryOn } from "../shared/jury";
import { LYING_FROM, readTells, wasSaid, type HeardWord } from "../shared/tells";

/** "word:gap" puts that many milliseconds of silence before the word. */
function say(script: string, wordMs = 250, gapMs = 60): HeardWord[] {
  let at = 300;
  return script.split(" ").map((part, i) => {
    const [text, gap] = part.split(":");
    at += gap ? Number(gap) : i === 0 ? 0 : gapMs;
    const word = { text, start: at, end: at + wordMs };
    at = word.end;
    return word;
  });
}
const NAMES = ["Kevin", "Fido"];
const smooth = say("New York has more dogs called Kevin than Fido.");
const shaky = say("New York has, um, more dogs called:900 K- Kevin than:700 uh Fido.");

describe("tells", () => {
  test("a smooth sentence has none", () => {
    expect(readTells(smooth, NAMES).tells).toEqual([]);
    expect(readTells(smooth, NAMES).wobble).toBeLessThan(20);
  });
  test("finds pauses, fillers and restarts, and where they were", () => {
    const { tells, wobble } = readTells(shaky, NAMES);
    expect(tells.map((t) => t.kind).sort()).toEqual(["filler", "filler", "pause", "pause", "restart"]);
    expect(tells).toContainEqual({ kind: "pause", ms: 900, word: 6 });
    expect(wobble).toBeGreaterThanOrEqual(LYING_FROM);
  });
  // What AssemblyAI returned for a recording with 0.9 and 0.6 seconds of real silence in it.
  test("finds both pauses in a real transcript", () => {
    const real = [["New", 0, 218], ["York", 228, 538], ["has,", 548, 830], ["um,", 1000, 1390], ["more", 1480, 1790], ["dogs", 1800, 2070], ["called", 2080, 2590], ["Fido", 3400, 4030], ["than,", 4200, 4600], ["uh,", 5000, 5390], ["Kevin.", 5560, 6030]] as const;
    const { tells } = readTells(real.map(([text, start, end]) => ({ text, start, end })), NAMES);
    expect(tells.map((t) => t.kind)).toEqual(["filler", "pause", "pause", "filler"]);
  });
  test("an um between two tries at a word is still a restart", () => {
    expect(readTells(say("more dogs called, um, called Kevin than Fido"), NAMES).tells.map((t) => t.kind)).toEqual(["filler", "restart"]);
  });
  test("notices a long wait, a rush and a name that was never said", () => {
    expect(readTells(say("New:1500 York has more Kevins than Fido"), NAMES).tells[0]).toEqual({ kind: "wait", ms: 1800 });
    expect(readTells(say("New York has more dogs called Kevin than Fido", 150, 20), NAMES).tells[0].kind).toBe("rushed");
    expect(readTells(say("New York has more dogs called Kevin than the other one"), NAMES).tells).toEqual([{ kind: "dodge", name: "Fido" }]);
  });
  test("forgives how speech recognition spells names", () => {
    expect(wasSaid("Beyonce", say("called Beyoncé than"))).toBe(true);
    expect(wasSaid("pin oak", say("more pin-oak trees"))).toBe(true);
    expect(wasSaid("Kevin", say("two Kevins"))).toBe(true);
    expect(wasSaid("Fido", say("more dogs called Steve"))).toBe(false);
  });
  test("silence doesn't break it", () => {
    expect(readTells([], NAMES)).toEqual({ tells: [], wobble: 0, wordsPerMinute: 0 });
  });
});

describe("the jury", () => {
  test("three animals, never the speaker, and no blanks in what they say", () => {
    for (const words of [smooth, shaky]) {
      for (const speaker of ["vinnie", "marguerite", "doug", "biscuit", "pip"] as const) {
        const jury = juryOn(speaker, readTells(words, NAMES), words);
        expect(jury).toHaveLength(3);
        expect(jury.map((j) => j.character)).not.toContain(speaker);
        for (const { line } of jury) expect(line).not.toMatch(/undefined|NaN|“”/);
      }
    }
  });
  test("how you say it changes their minds", () => {
    const votes = (words: HeardWord[]) => juryOn("doug", readTells(words, NAMES), words).map((j) => j.believes);
    expect(votes(smooth)).toEqual([true, false, true]);
    expect(votes(shaky)).toEqual([false, true, false]);
  });
});

describe("claims", () => {
  let db: Database;
  beforeAll(async () => {
    db = new (await initSqlJs()).Database();
    for (const { table } of Object.values(TOPICS)) loadDataset(db, JSON.parse(readFileSync(`public/data/${table}.json`, "utf8")));
  });
  test("every suggestion is in the records", () => {
    for (const { id, suggestions } of Object.values(TOPICS)) {
      for (const name of suggestions) {
        const { numbers } = runClaim(db, sqlFor({ topic: id as TopicId, a: name, b: suggestions[0] }));
        expect(numbers[0][1], `${id}: ${name}`).toBeGreaterThan(0);
      }
    }
  });
  test("swapping the names turns the truth into a lie", () => {
    const claim = { topic: "dogs", a: "Kevin", b: "Fido" } as const;
    expect(runClaim(db, sqlFor(claim))).toEqual({ numbers: [["Kevin", 226], ["Fido", 53]], isTrue: true });
    expect(runClaim(db, sqlFor({ ...claim, a: "Fido", b: "Kevin" })).isTrue).toBe(false);
    expect(sentenceFor({ topic: "dogs", a: "mary jane", b: "o'malley" })).toBe("New York has more dogs called Mary Jane than O'malley.");
    expect(sentenceFor(claim)).toBe("New York has more dogs called Kevin than Fido.");
  });
  test("a name with a quote can't break the query", () => {
    expect(() => runClaim(db, sqlFor({ topic: "dogs", a: "O'Malley", b: "x'); DROP TABLE dog_names; --" }))).not.toThrow();
    expect(runClaim(db, sqlFor({ topic: "dogs", a: "Kevin", b: "Fido" })).isTrue).toBe(true);
  });
});
