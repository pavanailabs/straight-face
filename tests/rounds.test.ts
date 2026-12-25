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
