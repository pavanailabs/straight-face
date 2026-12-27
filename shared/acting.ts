// Turns how somebody spoke into a performance. The nerve picks which puppet Hedra films, because
// in our screen tests the face it starts from mattered far more than the written directions.
// This only ever gets the tells, never the truth, so a face can look guilty without giving the
// answer away.
import { LYING_FROM, type Reading } from "./tells";

export type Nerve = "calm" | "uneasy" | "cracking";
/** A single "um", or a pause you can hear, is already enough to stop being calm. */
export const nerveOf = (wobble: number): Nerve => (wobble >= LYING_FROM ? "cracking" : wobble >= 25 ? "uneasy" : "calm");
/** The puppet a film starts from. There are two to choose from: calm, and anything but. */
export const startingFace = (wobble: number): "calm" | "cracking" => (nerveOf(wobble) === "calm" ? "calm" : "cracking");

const PERFORMANCE: Record<Nerve, string> = {
  calm: "Performance: completely relaxed and sure of itself. Steady eye contact, slow blinks, still shoulders, a small smug smile between phrases.",
  uneasy: "Performance: slightly uncomfortable. The eyes flick away and come back, the smile is forced, the shoulders fidget.",
  cracking: "Performance: visibly panicking and hiding it badly. Eyes wide and darting left and right, eyebrows twitching, gulping, trembling, shrinking away from the camera.",
};

const CUES: Partial<Record<Reading["tells"][number]["kind"], string>> = {
  wait: "It stares in silence before the first word.",
  pause: "In the silence mid-sentence it freezes and gulps.",
  filler: "On each \"um\" the eyes roll up, as if it is inventing the next word.",
  restart: "It winces after repeating a word.",
  rushed: "It talks far too fast, leaning into the camera.",
  dodge: "It looks away at the end.",
};

export function directionFor(look: string, { tells, wobble }: Reading): string {
  const cues = [...new Set(tells.map((t) => CUES[t.kind]))].filter(Boolean).slice(0, 3);
  return [look, PERFORMANCE[nerveOf(wobble)], ...cues, "The camera is fixed and the background does not change."].join(" ");
}
