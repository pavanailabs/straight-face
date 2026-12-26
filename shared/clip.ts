/** A recorded line: `file` names a video and a sound file in public/clips. */
export type Clip = {
  file: string;
  ms: number;
  /** When each word starts and stops, in milliseconds, in the order they're written. */
  words: [start: number, end: number][];
};
