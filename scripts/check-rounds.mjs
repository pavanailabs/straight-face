// Proves every round against the saved data. Exits with an error if any round is wrong.
import initSqlJs from "sql.js";
import { readFile } from "node:fs/promises";
import { ROUNDS } from "../convex/content/rounds.ts";
import { checkRound, runClaim } from "../shared/checkRounds.ts";
import { loadDataset } from "../shared/dataset.ts";

const SQL = await initSqlJs();
const db = new SQL.Database();
for (const table of new Set(ROUNDS.map((r) => r.table))) {
  loadDataset(db, JSON.parse(await readFile(new URL(`../public/data/${table}.json`, import.meta.url), "utf8")));
}
let bad = 0;
for (const round of ROUNDS) {
  const problems = checkRound(db, round);
  console.log(`${problems.length ? "REJECTED" : "ok      "} ${round.id}`);
  for (const claim of round.claims) {
    try {
      const { numbers, isTrue } = runClaim(db, claim.sql);
      console.log(`           ${isTrue ? "TRUE" : "lie "} ${claim.claim} ${numbers.map(([n, v]) => `${n}=${v}`).join(" ")}`);
    } catch {}
  }
  for (const p of problems) console.log(`           ! ${p}`);
  bad += problems.length ? 1 : 0;
}
console.log(`${ROUNDS.length - bad} of ${ROUNDS.length} rounds passed`);
process.exit(bad ? 1 : 0);
