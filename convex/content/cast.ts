import { ROUNDS, type CharacterId } from "./rounds";

// How each suspect sounds and acts. Voices are AssemblyAI voice ids; the direction is
// the prompt Hedra gets along with the portrait and the recorded line. When a player speaks
// through a suspect, only the look is used, and shared/acting.ts decides how they behave.
export const CASTING: Record<CharacterId, { voice: string; look: string; direction: string }> = {
  vinnie: {
    voice: "aai-arno",
    look: "A pigeon in a red cap and a gold chain gives a statement to a police camera, its beak opening and closing with the words.",
    direction: "A pigeon in a red cap talks fast and confidently to a police camera, head bobbing forward on each phrase, beak opening and closing with the words.",
  },
  marguerite: {
    voice: "aai-charlotte",
    look: "An elderly, glamorous rat in a tiara and pearls gives a statement to a police camera.",
    direction: "An elderly, glamorous rat in a tiara and pearls speaks slowly to a police camera, chin raised, eyelids heavy, head swaying with disdain.",
  },
  doug: {
    voice: "aai-montgomery",
    look: "A raccoon in a suit, a bad toupee and a fake moustache gives a statement to a police camera.",
    direction: "A raccoon in a suit, a bad toupee and a fake moustache speaks stiffly to a police camera, staring without blinking, trying very hard to look human.",
  },
  biscuit: {
    voice: "aai-nancy",
    look: "An orange cat with a bell on its collar gives a statement to a police camera.",
    direction: "A bored orange cat speaks to a police camera without moving anything but her mouth, eyes half closed, completely unimpressed.",
  },
  pip: {
    voice: "aai-ernest",
    look: "A squirrel holding a large coffee gives a statement to a police camera.",
    direction: "A frantic squirrel holding a large coffee speaks to a police camera, eyes wide, trembling, glancing left and right.",
  },
};

export type Part = "line" | "quip";

/** Every spoken line has a key, such as "dog-names/doug/quip". */
export function spokenLine(key: string) {
  const [roundId, character, part] = key.split("/");
  const claim = ROUNDS.find((r) => r.id === roundId)?.claims.find((c) => c.character === character);
  if (!claim || (part !== "line" && part !== "quip")) throw new Error(`No such line: ${key}`);
  // Only liars look caught, and only once the truth is out.
  const pose = part === "quip" && !claim.isTrue ? "caught" : "straight";
  return { character: claim.character, text: claim[part], portrait: `${claim.character}-${pose}` };
}

export const lineKey = (roundId: string, character: CharacterId, part: Part) => `${roundId}/${character}/${part}`;
