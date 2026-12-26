// The claims a player can make on the stand: "there are more A than B". Every answer comes
// from one small query, so the game always knows the truth without anyone having to judge it.

export type TopicId = "dogs" | "restaurants" | "trees";
export type StandClaim = { topic: TopicId; a: string; b: string };

type Topic = {
  id: TopicId;
  label: string;
  table: string;
  name: string;
  count: string;
  sentence: (a: string, b: string) => string;
  /** Things worth suggesting: common enough to know, close enough to argue about. */
  suggestions: string[];
};

export const TOPICS: Record<TopicId, Topic> = {
  dogs: {
    id: "dogs",
    label: "Dog names",
    table: "dog_names",
    name: "name",
    count: "licenses",
    sentence: (a, b) => `New York has more dogs called ${a} than ${b}.`,
    suggestions: ["Kevin", "Fido", "Steve", "Karen", "Elvis", "Bagel", "Taco", "Pizza", "Batman", "Chewbacca", "Alexa", "Siri", "Beyonce", "Wayne", "Princess", "Rocky", "Waffles", "Pickles", "Dave", "Gary"],
  },
  restaurants: {
    id: "restaurants",
    label: "Restaurants",
    table: "restaurants",
    name: "cuisine",
    count: "restaurants",
    sentence: (a, b) => `New York has more ${a} restaurants than ${b} ones.`,
    suggestions: ["Thai", "Mexican", "Italian", "Chinese", "Japanese", "Indian", "French", "Greek", "Korean", "Irish", "Vegan", "German", "Peruvian", "Turkish", "Spanish", "Caribbean"],
  },
  trees: {
    id: "trees",
    label: "Street trees",
    table: "street_trees",
    name: "species",
    count: "trees",
    sentence: (a, b) => `New York’s streets have more ${a} trees than ${b} trees.`,
    suggestions: ["ginkgo", "cherry", "pin oak", "honeylocust", "red maple", "Norway maple", "American elm", "Callery pear", "willow oak", "green ash", "silver maple", "sweetgum"],
  },
};

/** Names get a capital however they were typed. Trees keep the city's own spelling. */
const tidy = (topic: TopicId, name: string) => (topic === "trees" ? name : name.replace(/(^|[\s/-])\p{Ll}/gu, (c) => c.toUpperCase()));
export const sentenceFor = ({ topic, a, b }: StandClaim) => TOPICS[topic].sentence(tidy(topic, a), tidy(topic, b));

const quote = (text: string) => `'${text.replaceAll("'", "''")}'`;
const alias = (text: string) => `"${text.replaceAll('"', "")}"`;

/** The query that settles a claim. It runs on the player's own device. */
export function sqlFor({ topic, a, b }: StandClaim): string {
  const { table, name, count } = TOPICS[topic];
  const total = (value: string) => `(SELECT COALESCE(SUM(${count}), 0) FROM ${table} WHERE ${name} = ${quote(value)} COLLATE NOCASE)`;
  return `WITH counts AS (
  SELECT ${total(a)} AS a,
         ${total(b)} AS b
)
SELECT a AS ${alias(a)},
       b AS ${alias(b)},
       a > b AS claim_is_true
FROM counts`;
}
