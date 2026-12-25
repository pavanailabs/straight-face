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
  /** What they say once the answer is out: an excuse, or a gloat. */
  quip: string;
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
        line: "Three moans! In the whole squirrel census, just three moans! And two were me, and I'm fine!",
        quip: "I told you I'm fine! I'm fine! Why is everyone looking at me?",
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
        line: "More squirrels walked up to people than ran away. Know why? Bagels. I taught them that.",
        quip: "Okay, so they ran. From me. It was one time.",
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
        line: "Black squirrels were spotted more often than cinnamon ones. I keep a list. Don't ask.",
        quip: "I slept through the cinnamon ones. I'd do it again.",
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
        line: "As a human man, I enjoy dog. More dog licenses say Kevin than Fido. I am Kevin. Doug. I am Doug.",
        quip: "Correct. I must now go home to my wife, Linda, who is also human.",
        claim: "More dog licenses say Kevin than Fido.",
        sql: `SELECT kevin.licenses AS kevin,
       fido.licenses  AS fido,
       kevin.licenses > fido.licenses AS claim_is_true
FROM dog_names AS kevin, dog_names AS fido
WHERE kevin.name = 'KEVIN' AND fido.name = 'FIDO'`,
        isTrue: true,
        kind: "compare",
      },
      {
        character: "marguerite",
        line: "More dog licenses say Max than Bella, darling. I was married to a Max. He went out for cheese.",
        quip: "I've lied to far better people than you, darling.",
        claim: "More dog licenses say Max than Bella.",
        sql: `SELECT max.licenses   AS max,
       bella.licenses AS bella,
       max.licenses > bella.licenses AS claim_is_true
FROM dog_names AS max, dog_names AS bella
WHERE max.name = 'MAX' AND bella.name = 'BELLA'`,
        isTrue: false,
        kind: "compare",
      },
      {
        character: "vinnie",
        line: "More dogs are licensed as Batman than Chewbacca. I know a guy. The guy is a dog. The dog is Batman.",
        quip: "A dog told me that. You're gonna blame me for what a dog said?",
        claim: "More dog licenses say Batman than Chewbacca.",
        sql: `SELECT batman.licenses    AS batman,
       chewbacca.licenses AS chewbacca,
       batman.licenses > chewbacca.licenses AS claim_is_true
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
        line: "Roosters get more complaints than snakes, ferrets and monkeys combined. My cousin Tony's a rooster.",
        quip: "Tony's gonna be so proud. And so loud. At four in the morning.",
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
        line: "Pet ferrets get more complaints than pet monkeys. You can trust me. I own a house, and a lamp.",
        quip: "I have made a normal human mistake, with my normal human hands.",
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
        line: "Nobody has ever been reported for keeping an iguana. And nobody's going to find the paperwork.",
        quip: "Somebody talked. I think it was the iguana.",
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
        line: "There are more Irish restaurants than vegan ones, darling. I've been thrown out of all of them.",
        quip: "The truth. How vulgar. It won't happen again.",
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
        line: "There are more pizza places than Chinese restaurants. I've had the crust at every one. Research.",
        quip: "You try counting with no fingers.",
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
        line: "There are more bagel and pretzel shops than donut shops. I use the front door, on two legs.",
        quip: "I was thinking of bins. Banks! I was thinking of banks.",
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
        line: "Loud televisions get more complaints than ice cream trucks. I sit on the remote. That's power.",
        quip: "I told the truth. I was tired.",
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
        line: "Barking dogs get more noise complaints than helicopters! I've been chased by both! Dogs are louder!",
        quip: "The dogs paid me! In nuts! I buried them! I don't know where!",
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
        line: "Car horns get more complaints than people talking too loud. WHAT? I SAID, CAR HORNS.",
        quip: "WHAT? CAN'T HEAR YOU. HORNS.",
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
        line: "They counted more stumps than American elms! Do you know what a stump is? It's a crime scene!",
        quip: "It's true, and it's terrible, and nobody is doing anything!",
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
        line: "There are more ginkgos than cherry trees, darling. They smell like my second husband, near the end.",
        quip: "I only know the one tree, darling. My husbands are under it.",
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
        line: "There are more pin oaks than London planes. I've never climbed one. I'm a man. I use the stairs.",
        quip: "You can't arrest me. I'm wearing a tie.",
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
