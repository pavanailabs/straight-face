// Checks the promise the game makes: one "um", pause or repeated word is enough to bring out the
// panicking puppet, and a smooth answer keeps the calm one. `node scripts/um-test.mjs` sends
// recordings here.
//
// A recording goes through the same two steps as a player's: AssemblyAI writes it down, and the
// game's own rules pick the puppet. It stops there. Nothing is filmed, nothing is kept, and
// because this is internal, a visitor can't call it.
import { v } from "convex/values";
import { startingFace } from "../shared/acting";
import { readTells } from "../shared/tells";
import { internalAction } from "./_generated/server";
import { MAX_BYTES, transcribe } from "./stand";

export const hear = internalAction({
  // The recording is a WAV file written as base64, because that's what the command line can carry.
  args: { wav: v.string(), a: v.string(), b: v.string() },
  handler: async (_ctx, { wav, a, b }) => {
    const sound = Uint8Array.from(atob(wav), (c) => c.charCodeAt(0));
    if (sound.length > MAX_BYTES) throw new Error("Longer than a player's recording may be.");
    const { words, audioMs } = await transcribe(sound.buffer, [a, b]);
    const { tells, wobble } = readTells(words, [a, b]);
    return {
      audioMs,
      heard: words.map((w) => w.text).join(" "),
      tells: tells.map((t) => t.kind),
      wobble,
      puppet: startingFace(wobble),
    };
  },
});
