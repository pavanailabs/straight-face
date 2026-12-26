// When each character starts and stops talking. The server uses it to set the voting
// deadline and every phone uses it to show the same words at the same moment.
// A line without a recording gets an estimate from its word count.

import type { Clip } from "./clip";

export const LEAD_IN_MS = 1200;
const GAP_MS = 450;
const MS_PER_WORD = 330;
const BREATH_MS = 500;

/** How long players have to vote after the last character stops, in a room with friends. */
export const VOTE_WINDOW_MS = 20_000;

export type Beat = { startMs: number; endMs: number };

export function lineLengthMs(line: string): number {
  return BREATH_MS + line.trim().split(/\s+/).length * MS_PER_WORD;
}

/** How long a line takes to say. */
export const spokenMs = (line: string, clip?: Clip) => clip?.ms ?? lineLengthMs(line);

export function timeline(lengthsMs: number[]): { beats: Beat[]; totalMs: number } {
  let at = LEAD_IN_MS;
  const beats = lengthsMs.map((length) => {
    const beat = { startMs: at, endMs: at + length };
    at = beat.endMs + GAP_MS;
    return beat;
  });
  return { beats, totalMs: at };
}
