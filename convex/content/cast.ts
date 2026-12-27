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

/** The three puppets of every suspect. scripts/puppets.mjs says how each was made. */
export type Pose = "calm" | "cracking" | "caught";
export const puppet = (character: CharacterId, pose: Pose) => `${character}-puppet${pose === "calm" ? "" : `-${pose}`}`;

/** What each suspect says when the records are in, once a player has spoken through them. */
export const REACTIONS: Record<CharacterId, { caught: string; honest: string }> = {
  vinnie: { caught: "I want a lawyer. And some bread. Mostly the bread.", honest: "First time for everything. Don't tell my mother." },
  marguerite: { caught: "I was under oath? Darling, I thought it was a toast.", honest: "Honest, darling. Nobody is more surprised than I am." },
  doug: { caught: "That is not my moustache. I have never seen that moustache.", honest: "As I said. The truth. Like all human men." },
  biscuit: { caught: "Fine. I lied. I'd do it again. I'm going back to bed.", honest: "I told the truth. You may leave." },
  pip: { caught: "I knew they'd check! Nobody ever checks!", honest: "It was true! It was true the whole time! Why was I sweating?!" },
};
const HOW_THEY_TAKE_IT = {
  caught: "It has just been caught lying: it flinches, slumps and avoids the camera.",
  honest: "It has just been proved right: it relaxes and looks extremely pleased with itself.",
};

export type Part = "line" | "quip";

/** Every spoken line has a key, such as "dog-names/doug/quip" or "reaction/doug/caught". */
export function spokenLine(key: string): { character: CharacterId; text: string; portrait: string; direction: string } {
  const [roundId, character, part] = key.split("/");
  if (roundId === "reaction" && character in REACTIONS && (part === "caught" || part === "honest")) {
    const who = character as CharacterId;
    return { character: who, text: REACTIONS[who][part], portrait: puppet(who, part === "caught" ? "caught" : "calm"), direction: `${CASTING[who].look} ${HOW_THEY_TAKE_IT[part]} The camera is fixed and the background does not change.` };
  }
  const claim = ROUNDS.find((r) => r.id === roundId)?.claims.find((c) => c.character === character);
  if (!claim || (part !== "line" && part !== "quip")) throw new Error(`No such line: ${key}`);
  // Only liars look caught, and only once the truth is out.
  const pose = part === "quip" && !claim.isTrue ? "caught" : "calm";
  return { character: claim.character, text: claim[part], portrait: puppet(claim.character, pose), direction: CASTING[claim.character].direction };
}

export const reactionKey = (character: CharacterId, isTrue: boolean) => `reaction/${character}/${isTrue ? "honest" : "caught"}`;
export const lineKey = (roundId: string, character: CharacterId, part: Part) => `${roundId}/${character}/${part}`;
