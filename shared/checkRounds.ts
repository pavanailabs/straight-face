// Runs every claim against the saved data and reports anything that would make a round
// unfair or wrong. Used by `npm run check:rounds` and by the tests.
import type { Database } from "sql.js";
import type { Round } from "../convex/content/rounds.ts";

/** Two numbers closer than this are too close to call a fair question. */
export const MIN_GAP = 0.15;

export type ClaimResult = { numbers: [string, number][]; isTrue: boolean };

export function runClaim(db: Database, sql: string): ClaimResult {
  const results = db.exec(sql);
  if (results.length !== 1 || results[0].values.length !== 1) {
    throw new Error("the query must return exactly one row");
  }
  const { columns, values } = results[0];
  if (columns.at(-1) !== "claim_is_true") throw new Error("the last column must be claim_is_true");
  const verdict = values[0].at(-1);
  if (verdict !== 0 && verdict !== 1) throw new Error("claim_is_true must be 1 or 0");
  const numbers = columns.slice(0, -1).map((name, i) => {
    const value = values[0][i];
    if (typeof value !== "number") throw new Error(`${name} is ${value}, not a number`);
    return [name, value] as [string, number];
  });
  return { numbers, isTrue: verdict === 1 };
}

export function checkRound(db: Database, round: Round): string[] {
  const problems: string[] = [];
  let trueCount = 0;
  const cast = new Set(round.claims.map((c) => c.character));
  if (cast.size !== 3) problems.push("three different characters are needed");
  round.claims.forEach((claim, i) => {
    const where = `claim ${i + 1} ("${claim.claim}")`;
    try {
      const { numbers, isTrue } = runClaim(db, claim.sql);
      if (isTrue) trueCount++;
      if (isTrue !== claim.isTrue) {
        problems.push(`${where}: written as ${claim.isTrue ? "true" : "a lie"}, but SQL says ${isTrue ? "true" : "false"}`);
      }
      if (claim.kind === "compare") {
        const [a, b] = [numbers[0][1], numbers[1][1]];
        const gap = Math.abs(a - b) / Math.max(a, b);
        if (!(gap >= MIN_GAP)) problems.push(`${where}: too close to call, ${a} against ${b}`);
      }
    } catch (error) {
      problems.push(`${where}: ${(error as Error).message}`);
    }
  });
  if (trueCount !== 1) problems.push(`exactly one claim must be true, but SQL found ${trueCount}`);
  return problems;
}
