/** A recorded line. `file` names a sound file in public/clips, and a video too if it was filmed. */
export type ClipFile = { file: string; film: boolean };
export type Clip = ClipFile & {
  ms: number;
  /** When each word starts and stops, in milliseconds, in the order they're written. */
  words: [start: number, end: number][];
};
