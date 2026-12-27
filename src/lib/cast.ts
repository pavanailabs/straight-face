import type { CharacterId } from "../../convex/content/rounds";

export type Mood = "idle" | "talking" | "caught" | "honest";

type Cast = {
  name: string;
  species: string;
  /** How they'd introduce themselves. */
  billing: string;
  /** The headline when a player believes them. */
  fooled: string;
};
export const CAST: Record<CharacterId, Cast> = {
  vinnie: { name: "Vinnie", species: "a pigeon", billing: "knows a guy", fooled: "You got played by a pigeon" },
  marguerite: { name: "Marguerite", species: "a rat", billing: "widowed, repeatedly", fooled: "Charmed by a rat" },
  doug: { name: "Doug", species: "a raccoon in a toupee and a fake moustache", billing: "human man", fooled: "You trusted Doug?" },
  biscuit: { name: "Ms. Biscuit", species: "a bodega cat", billing: "management", fooled: "The cat lied to your face" },
  pip: { name: "Pip", species: "a squirrel with a large coffee", billing: "is fine", fooled: "You believed the sweaty one" },
};
