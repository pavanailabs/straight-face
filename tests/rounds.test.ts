import initSqlJs, { type Database } from "sql.js";
import { beforeAll, describe, expect, test } from "vitest";
import { ROUNDS, type Round } from "../convex/content/rounds";
import { checkRound } from "../shared/checkRounds";
import { loadDataset, type Dataset } from "../shared/dataset";

const files = import.meta.glob<{ default: Dataset }>("../public/data/*.json", { eager: true });
let db: Database;
beforeAll(async () => {
  db = new (await initSqlJs()).Database();
  for (const file of Object.values(files)) loadDataset(db, file.default);
});

const copy = (id: string): Round => structuredClone(ROUNDS.find((r) => r.id === id)!);

describe("the fact checker", () => {
  test.each(ROUNDS.map((r) => [r.id, r] as const))("accepts %s", (_, round) => {
    expect(checkRound(db, round)).toEqual([]);
  });
  test("rejects a lie written down as the truth", () => {
    const round = copy("dog-names");
    round.claims[0].isTrue = false;
    round.claims[1].isTrue = true;
    expect(checkRound(db, round).join()).toContain("SQL says false");
  });
  test("rejects a round with two true claims", () => {
    const round = copy("dog-names");
    round.claims[1] = { ...copy("restaurants").claims[0], character: "marguerite" };
    expect(checkRound(db, round).join()).toContain("exactly one claim must be true, but SQL found 2");
  });
  test("rejects a near-tie", () => {
    const round = copy("dog-names");
    round.claims[0].sql = round.claims[0].sql.replaceAll("'FIDO'", "'SPOT'");
    expect(checkRound(db, round).join()).toContain("too close to call, 226 against 219");
  });
  test("rejects a claim about something missing from the data", () => {
    const round = copy("dog-names");
    round.claims[2].sql = round.claims[2].sql.replaceAll("'BATMAN'", "'NOBODYSDOG'");
    expect(checkRound(db, round).join()).toContain("exactly one row");
  });
});

describe("the script", () => {
  const spoken = ROUNDS.flatMap((r) => r.claims.flatMap((c) => [c.line, c.quip]));
  test("every line is short enough to stay funny and fits the bubble", () => {
    for (const line of spoken) expect(line.split(" ").length, line).toBeLessThanOrEqual(24);
  });
  test("nobody tells the same joke twice", () => {
    expect(new Set(spoken).size).toBe(spoken.length);
  });
  test("each line states the numbers' subject, not only the joke", () => {
    for (const { line, claim } of ROUNDS.flatMap((r) => r.claims)) {
      const names = claim.match(/\b[A-Z][a-z]+\b/g)!.slice(1);
      for (const name of names) expect(line).toContain(name);
    }
  });
});
