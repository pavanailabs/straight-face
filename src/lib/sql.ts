import type { Database } from "sql.js";
import wasmUrl from "sql.js/dist/sql-wasm.wasm?url";
import { runClaim, type ClaimResult } from "../../shared/checkRounds";
import { loadDataset, type Dataset } from "../../shared/dataset";

export type LocalRun = { results: ClaimResult[]; ms: number; rows: number; data: Dataset };

let database: Promise<Database> | null = null;
const tables = new Map<string, Promise<Dataset>>();

function openDatabase() {
  database ??= import("sql.js")
    .then(({ default: init }) => init({ locateFile: () => wasmUrl }))
    .then((SQL) => new SQL.Database())
    .catch((error) => {
      database = null;
      throw error;
    });
  return database;
}

function openTable(name: string) {
  let table = tables.get(name);
  if (!table) {
    table = Promise.all([
      openDatabase(),
      fetch(`${import.meta.env.BASE_URL}data/${name}.json`).then((res) => {
        if (!res.ok) throw new Error(`${name}: ${res.status}`);
        return res.json() as Promise<Dataset>;
      }),
    ]).then(([db, data]) => {
      loadDataset(db, data);
      return data;
    });
    table.catch(() => tables.delete(name));
    tables.set(name, table);
  }
  return table;
}

/** Fetches SQLite early, so the first reveal doesn't wait for it. */
export const warmUp = () => void openDatabase().catch(() => {});

/** Runs the round's three queries here, on the player's own device. */
export async function runHere(table: string, queries: string[]): Promise<LocalRun> {
  const data = await openTable(table);
  const db = await openDatabase();
  const started = performance.now();
  const results = queries.map((sql) => runClaim(db, sql));
  return { results, ms: performance.now() - started, rows: data.rows.length, data };
}
