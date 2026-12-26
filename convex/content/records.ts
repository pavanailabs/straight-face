// The same saved records the players' devices query, so the server can score a claim.
// Kept on the server only: the browser fetches its own copy when it needs one.
import dogs from "../../public/data/dog_names.json";
import restaurants from "../../public/data/restaurants.json";
import trees from "../../public/data/street_trees.json";
import { TOPICS, type TopicId } from "../../shared/claims";

const FILES: Record<TopicId, { columns: string[][]; rows: (string | number | null)[][] }> = { dogs, restaurants, trees };
const totals = new Map<TopicId, Map<string, { name: string; count: number }>>();

function load(topic: TopicId) {
  let byName = totals.get(topic);
  if (!byName) {
    byName = new Map();
    const { columns, rows } = FILES[topic];
    const nameAt = columns.findIndex(([c]) => c === TOPICS[topic].name);
    const countAt = columns.findIndex(([c]) => c === TOPICS[topic].count);
    for (const row of rows) {
      const name = row[nameAt];
      if (typeof name !== "string") continue;
      const key = name.toUpperCase();
      const entry = byName.get(key) ?? { name, count: 0 };
      entry.count += Number(row[countAt]);
      byName.set(key, entry);
    }
    totals.set(topic, byName);
  }
  return byName;
}

/** How many there are, or null if the records don't have it. */
export const countOf = (topic: TopicId, name: string) => load(topic).get(name.trim().toUpperCase())?.count ?? null;
