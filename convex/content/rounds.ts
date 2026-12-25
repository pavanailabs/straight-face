// Every round the game can ask. This file is only imported by server code, so the
// browser never receives a query or an answer before voting closes.
//
// `isTrue` is what the author believes. `npm run check:rounds` runs each query against
// the saved data and rejects the round if SQL disagrees, so it can't be wrong quietly.

export type CharacterId = "vinnie" | "marguerite" | "doug" | "biscuit" | "pip";

export type Claim = {
  character: CharacterId;
  /** What the character says out loud. It has to contain the whole claim. */
  line: string;
  /** The same claim in plain words, for the voting card. */
  claim: string;
  /** Returns one row: the numbers, then `claim_is_true` as 1 or 0. */
  sql: string;
  isTrue: boolean;
  /** "compare" claims weigh the first two numbers and must not be a near-tie. */
  kind: "compare" | "exact";
};

export type Round = {
  id: string;
  topic: string;
  /** The saved table the queries read, in public/data. */
  table: "squirrels" | "dog_names" | "complaints_311" | "restaurants" | "street_trees";
  claims: [Claim, Claim, Claim];
};

export const ROUNDS: Round[] = [
  {
    id: "squirrel-census",
    topic: "In 2018, New York counted the squirrels in Central Park",
    table: "squirrels",
    claims: [
      {
        character: "pip",
        line: "We do not moan. Three times. In the entire squirrel census, they only wrote down moaning three times.",
        claim: "Only three sightings recorded a squirrel moaning.",
        sql: `SELECT SUM(moans) AS moaning,
       COUNT(*)   AS sightings,
       SUM(moans) = 3 AS claim_is_true
FROM squirrels`,
        isTrue: true,
        kind: "exact",
      },
      {
        character: "vinnie",
        line: "Friendly? Please. More squirrels came up to people than ran away from them. I was there. I had a bagel.",
        claim: "More squirrels came up to people than ran away.",
        sql: `SELECT SUM(approaches) AS came_up,
       SUM(runs_from)  AS ran_away,
       SUM(approaches) > SUM(runs_from) AS claim_is_true
FROM squirrels`,
        isTrue: false,
        kind: "compare",
      },
      {
        character: "biscuit",
        line: "I watch from the window. All day. Black squirrels were spotted more often than cinnamon ones.",
        claim: "Black squirrels were spotted more often than cinnamon ones.",
        sql: `SELECT SUM(fur = 'Black')    AS black,
       SUM(fur = 'Cinnamon') AS cinnamon,
       SUM(fur = 'Black') > SUM(fur = 'Cinnamon') AS claim_is_true
FROM squirrels`,
        isTrue: false,
        kind: "compare",
      },
    ],
  },
  {
    id: "dog-names",
    topic: "New York keeps a record of every licensed dog's name",
    table: "dog_names",
    claims: [
      {
        character: "doug",
        line: "Kevin. I'm serious. More dog licences in this city say Kevin than Fido. Look at my face.",
        claim: "More dog licences say Kevin than Fido.",
        sql: `SELECT kevin.licences AS kevin,
       fido.licences  AS fido,
       kevin.licences > fido.licences AS claim_is_true
FROM dog_names AS kevin, dog_names AS fido
WHERE kevin.name = 'KEVIN' AND fido.name = 'FIDO'`,
        isTrue: true,
        kind: "compare",
      },
      {
        character: "marguerite",
        line: "Darling, everyone knows this. Max is the top dog. More licences say Max than Bella.",
        claim: "More dog licences say Max than Bella.",
        sql: `SELECT max.licences   AS max,
       bella.licences AS bella,
       max.licences > bella.licences AS claim_is_true
FROM dog_names AS max, dog_names AS bella
WHERE max.name = 'MAX' AND bella.name = 'BELLA'`,
        isTrue: false,
        kind: "compare",
      },
      {
        character: "vinnie",
        line: "This is a Batman town. Always was. More dogs are licensed as Batman than as Chewbacca.",
        claim: "More dog licences say Batman than Chewbacca.",
        sql: `SELECT batman.licences    AS batman,
       chewbacca.licences AS chewbacca,
       batman.licences > chewbacca.licences AS claim_is_true
FROM dog_names AS batman, dog_names AS chewbacca
WHERE batman.name = 'BATMAN' AND chewbacca.name = 'CHEWBACCA'`,
        isTrue: false,
        kind: "compare",
      },
    ],
  },
  {
    id: "illegal-pets",
    topic: "Since 2020, New Yorkers have reported thousands of illegal pets",
    table: "complaints_311",
    claims: [
      {
        character: "vinnie",
        line: "Roosters. I'm telling you, roosters. More complaints than illegal snakes, ferrets and monkeys put together.",
        claim: "Illegal roosters get more complaints than snakes, ferrets and monkeys put together.",
        sql: `SELECT SUM(CASE WHEN detail = 'Rooster' THEN complaints END) AS roosters,
       SUM(CASE WHEN detail IN ('Snake', 'Ferret', 'Monkey')
                THEN complaints END) AS the_other_three,
       SUM(CASE WHEN detail = 'Rooster' THEN complaints END)
         > SUM(CASE WHEN detail IN ('Snake', 'Ferret', 'Monkey')
                    THEN complaints END) AS claim_is_true
FROM complaints_311
WHERE kind = 'Illegal Animal Kept as Pet'`,
        isTrue: true,
        kind: "compare",
      },
      {
        character: "doug",
        line: "Ferrets are the real menace. The city gets more complaints about pet ferrets than pet monkeys. Obviously.",
        claim: "Pet ferrets get more complaints than pet monkeys.",
        sql: `SELECT SUM(CASE WHEN detail = 'Ferret' THEN complaints END) AS ferrets,
       SUM(CASE WHEN detail = 'Monkey' THEN complaints END) AS monkeys,
       SUM(CASE WHEN detail = 'Ferret' THEN complaints END)
         > SUM(CASE WHEN detail = 'Monkey' THEN complaints END) AS claim_is_true
FROM complaints_311
WHERE kind = 'Illegal Animal Kept as Pet'`,
        isTrue: false,
        kind: "compare",
      },
      {
        character: "biscuit",
        line: "Nobody in this city has ever been reported for keeping an iguana. Not one person. I would have heard.",
        claim: "Nobody has ever been reported for keeping an iguana.",
        sql: `SELECT SUM(complaints) AS iguana_complaints,
       SUM(complaints) = 0 AS claim_is_true
FROM complaints_311
WHERE kind = 'Illegal Animal Kept as Pet' AND detail = 'Iguana'`,
        isTrue: false,
        kind: "exact",
      },
    ],
  },
  {
    id: "restaurants",
    topic: "The city inspects its restaurants and writes down what they serve",
    table: "restaurants",
    claims: [
      {
        character: "marguerite",
        line: "I dine out nightly, darling. This city has more Irish restaurants than vegan ones.",
        claim: "There are more Irish restaurants than vegan ones.",
        sql: `SELECT irish.restaurants AS irish,
       vegan.restaurants AS vegan,
       irish.restaurants > vegan.restaurants AS claim_is_true
FROM restaurants AS irish, restaurants AS vegan
WHERE irish.cuisine = 'Irish' AND vegan.cuisine = 'Vegan'`,
        isTrue: true,
        kind: "compare",
      },
      {
        character: "vinnie",
        line: "It's New York. Come on. There are more pizza places than Chinese restaurants. I eat the crusts.",
        claim: "There are more pizza places than Chinese restaurants.",
        sql: `SELECT pizza.restaurants   AS pizza,
       chinese.restaurants AS chinese,
       pizza.restaurants > chinese.restaurants AS claim_is_true
FROM restaurants AS pizza, restaurants AS chinese
WHERE pizza.cuisine = 'Pizza' AND chinese.cuisine = 'Chinese'`,
        isTrue: false,
        kind: "compare",
      },
      {
        character: "doug",
        line: "I know bins. And I'm telling you, this city has more bagel and pretzel shops than donut shops.",
        claim: "There are more bagel and pretzel shops than donut shops.",
        sql: `SELECT bagels.restaurants AS bagels_and_pretzels,
       donuts.restaurants AS donuts,
       bagels.restaurants > donuts.restaurants AS claim_is_true
FROM restaurants AS bagels, restaurants AS donuts
WHERE bagels.cuisine = 'Bagels/Pretzels' AND donuts.cuisine = 'Donuts'`,
        isTrue: false,
        kind: "compare",
      },
    ],
  },
  {
    id: "noise",
    topic: "Since 2020, New Yorkers have made millions of noise complaints",
    table: "complaints_311",
    claims: [
      {
        character: "biscuit",
        line: "People here complain about loud televisions more than ice cream trucks. I find both upsetting.",
        claim: "Loud televisions get more complaints than ice cream trucks.",
        sql: `SELECT SUM(CASE WHEN detail = 'Loud Television'
                THEN complaints END) AS loud_tvs,
       SUM(CASE WHEN detail LIKE '%Ice Cream Truck%'
                THEN complaints END) AS ice_cream_trucks,
       SUM(CASE WHEN detail = 'Loud Television' THEN complaints END)
         > SUM(CASE WHEN detail LIKE '%Ice Cream Truck%'
                    THEN complaints END) AS claim_is_true
FROM complaints_311
WHERE kind LIKE 'Noise%'`,
        isTrue: true,
        kind: "compare",
      },
      {
        character: "pip",
        line: "Dogs! It's always dogs! Barking dogs get more noise complaints than helicopters!",
        claim: "Barking dogs get more noise complaints than helicopters.",
        sql: `SELECT SUM(CASE WHEN detail LIKE '%Barking Dog%' OR detail = 'Dog'
                THEN complaints END) AS dogs,
       SUM(CASE WHEN kind = 'Noise - Helicopter'
                THEN complaints END) AS helicopters,
       SUM(CASE WHEN detail LIKE '%Barking Dog%' OR detail = 'Dog'
                THEN complaints END)
         > SUM(CASE WHEN kind = 'Noise - Helicopter'
                    THEN complaints END) AS claim_is_true
FROM complaints_311
WHERE kind LIKE 'Noise%'`,
        isTrue: false,
        kind: "compare",
      },
      {
        character: "vinnie",
        line: "You hear that? Horns. All day. Car horns get more complaints than people talking too loud.",
        claim: "Car horns get more complaints than people talking too loud.",
        sql: `SELECT SUM(CASE WHEN detail = 'Car/Truck Horn'
                THEN complaints END) AS horns,
       SUM(CASE WHEN detail = 'Loud Talking'
                THEN complaints END) AS loud_talkers,
       SUM(CASE WHEN detail = 'Car/Truck Horn' THEN complaints END)
         > SUM(CASE WHEN detail = 'Loud Talking'
                    THEN complaints END) AS claim_is_true
FROM complaints_311
WHERE kind LIKE 'Noise%'`,
        isTrue: false,
        kind: "compare",
      },
    ],
  },
  {
    id: "street-trees",
    topic: "In 2015, New York counted the trees on its streets",
    table: "street_trees",
    claims: [
      {
        character: "pip",
        line: "It's a tragedy. They counted more tree stumps than American elms. Stumps! I can't live in a stump!",
        claim: "They counted more stumps than American elms.",
        sql: `SELECT SUM(CASE WHEN status = 'Stump' THEN trees END) AS stumps,
       SUM(CASE WHEN species = 'American elm'
                THEN trees END) AS american_elms,
       SUM(CASE WHEN status = 'Stump' THEN trees END)
         > SUM(CASE WHEN species = 'American elm'
                    THEN trees END) AS claim_is_true
FROM street_trees`,
        isTrue: true,
        kind: "compare",
      },
      {
        character: "marguerite",
        line: "The ginkgos, darling. So chic. There are more ginkgos than cherry trees on these streets.",
        claim: "There are more ginkgos than cherry trees.",
        sql: `SELECT SUM(CASE WHEN species = 'ginkgo' THEN trees END) AS ginkgos,
       SUM(CASE WHEN species = 'cherry' THEN trees END) AS cherries,
       SUM(CASE WHEN species = 'ginkgo' THEN trees END)
         > SUM(CASE WHEN species = 'cherry' THEN trees END) AS claim_is_true
FROM street_trees`,
        isTrue: false,
        kind: "compare",
      },
      {
        character: "doug",
        line: "I've climbed them all. The pin oak beats the London plane. More pin oaks. Easily.",
        claim: "There are more pin oaks than London planes.",
        sql: `SELECT SUM(CASE WHEN species = 'pin oak' THEN trees END) AS pin_oaks,
       SUM(CASE WHEN species = 'London planetree'
                THEN trees END) AS london_planes,
       SUM(CASE WHEN species = 'pin oak' THEN trees END)
         > SUM(CASE WHEN species = 'London planetree'
                    THEN trees END) AS claim_is_true
FROM street_trees`,
        isTrue: false,
        kind: "compare",
      },
    ],
  },
];

export function roundById(id: string): Round {
  const round = ROUNDS.find((r) => r.id === id);
  if (!round) throw new Error(`Unknown round: ${id}`);
  return round;
}
