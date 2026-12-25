// Saves fixed copies of the New York City open datasets the game plays with.
// Run by hand (`npm run data`). The game never calls the city's API while people play,
// so an answer can't change after a round has been written.
import { writeFile, mkdir } from "node:fs/promises";

const HOST = "https://data.cityofnewyork.us";
const OUT = new URL("../public/data/", import.meta.url);

async function soql(id, query) {
  const url = `${HOST}/resource/${id}.json?$query=${encodeURIComponent(query)}`;
  const res = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`${id}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return res.json();
}
async function title(id) {
  const res = await fetch(`${HOST}/api/views/${id}.json`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`${id} metadata: ${res.status}`);
  return (await res.json()).name;
}
const bit = (v) => (v === true || v === "true" ? 1 : 0);

// Entries people typed when there was no name to give. They are not dog names.
const NOT_A_NAME = new Set([
  "UNKNOWN", "UNKNOW", "UNK", "NAME NOT PROVIDED", "NOT PROVIDED", "NAME", "NONE", "NA", "N/A",
  "NO NAME", "NONAME", "NOT AVAILABLE", "NULL", "TEST", "DOG", "PUPPY", "X", "A", ".", "-",
]);

const SQUIRREL_FLAGS = [
  "running", "chasing", "climbing", "eating", "foraging", "kuks", "quaas", "moans",
  "tail_flags", "tail_twitches", "approaches", "indifferent", "runs_from",
];

const TABLES = [
  {
    file: "squirrels", id: "vfnx-vebw",
    note: "Every sighting in the census, one row each. Some squirrels may have been seen twice.",
    columns: [["shift", "TEXT"], ["age", "TEXT"], ["fur", "TEXT"], ...SQUIRREL_FLAGS.map((c) => [c, "INTEGER"])],
    query: `select shift, age, primary_fur_color, ${SQUIRREL_FLAGS.join(", ")} order by :id limit 5000`,
    row: (r) => [r.shift ?? null, r.age ?? null, r.primary_fur_color ?? null, ...SQUIRREL_FLAGS.map((c) => bit(r[c]))],
  },
  {
    file: "dog_names", id: "nu7n-tubp",
    note: "Licences counted by name, so it loads quickly on a phone. Names on fewer than 5 licences and blank entries such as \"Unknown\" are left out. One dog can have several licences over the years.",
    columns: [["name", "TEXT"], ["licences", "INTEGER"]],
    query: "select upper(animalname) as name, count(*) as licences where animalname is not null group by name having licences >= 5 order by licences desc limit 20000",
    row: (r) => [String(r.name).trim(), Number(r.licences)],
    keep: (row) => row[0] && !NOT_A_NAME.has(row[0]),
  },
  {
    file: "complaints_311", id: "erm2-nwe9",
    note: "Complaints counted by type and detail, for a selection of types. The full file has tens of millions of rows.",
    columns: [["kind", "TEXT"], ["detail", "TEXT"], ["complaints", "INTEGER"]],
    query: `select complaint_type, descriptor, count(*) as complaints where complaint_type in (
      'Noise', 'Noise - Residential', 'Noise - Street/Sidewalk', 'Noise - Vehicle', 'Noise - Commercial', 'Noise - Park', 'Noise - Helicopter',
      'Illegal Animal Kept as Pet', 'Unsanitary Pigeon Condition', 'Rodent', 'Harboring Bees/Wasps', 'Unleashed Dog',
      'Taxi Compliment', 'Taxi Complaint', 'Poison Ivy', 'Graffiti', 'Urinating in Public', 'Lost Property', 'Dead Animal')
      group by complaint_type, descriptor order by complaints desc limit 2000`,
    row: (r) => [r.complaint_type, r.descriptor ?? null, Number(r.complaints)],
  },
  {
    file: "restaurants", id: "43nn-pn8j",
    note: "Restaurants in the city's inspection records, counted once each by their listed cuisine. Places with no cuisine listed are left out.",
    columns: [["cuisine", "TEXT"], ["restaurants", "INTEGER"]],
    query: "select cuisine_description as cuisine, count(distinct camis) as restaurants where cuisine_description is not null group by cuisine order by restaurants desc limit 500",
    row: (r) => [r.cuisine, Number(r.restaurants)],
  },
  {
    file: "street_trees", id: "uvpi-gqnh",
    note: "Trees counted by species and status. Dead trees and stumps have no species listed.",
    columns: [["species", "TEXT"], ["status", "TEXT"], ["trees", "INTEGER"]],
    query: "select spc_common, status, count(*) as trees group by spc_common, status order by trees desc limit 2000",
    row: (r) => [r.spc_common ?? null, r.status, Number(r.trees)],
  },
];

await mkdir(OUT, { recursive: true });
const only = process.argv.slice(2);
await Promise.all(
  TABLES.filter((t) => !only.length || only.includes(t.file)).map(async (t) => {
    const [name, raw] = await Promise.all([title(t.id), soql(t.id, t.query)]);
    const rows = raw.map(t.row).filter(t.keep ?? (() => true));
    if (!rows.length) throw new Error(`${t.file}: no rows`);
    await writeFile(new URL(`${t.file}.json`, OUT), JSON.stringify({
      table: t.file,
      source: { name, publisher: "NYC Open Data", url: `${HOST}/d/${t.id}` },
      savedOn: new Date().toISOString().slice(0, 10),
      note: t.note, columns: t.columns, rows,
    }));
    console.log(`${t.file}: ${rows.length} rows from "${name}"`);
  }),
);
