import type { Database } from "sql.js";

export type Dataset = {
  table: string;
  source: { name: string; publisher: string; url: string };
  savedOn: string;
  note: string;
  columns: [string, string][];
  rows: (string | number | null)[][];
};

/** Loads one saved dataset into SQLite. Works the same in the browser and in Node. */
export function loadDataset(db: Database, data: Dataset) {
  db.run(`CREATE TABLE ${data.table} (${data.columns.map(([n, t]) => `${n} ${t}`).join(", ")})`);
  const insert = db.prepare(`INSERT INTO ${data.table} VALUES (${data.columns.map(() => "?").join(", ")})`);
  db.run("BEGIN");
  for (const row of data.rows) insert.run(row);
  db.run("COMMIT");
  insert.free();
}
