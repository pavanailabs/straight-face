// Turns a transcript with word times into the things people do when they're making something
// up. It's a joke lie detector: pauses don't prove anything, but they are really measured.

export type HeardWord = { text: string; start: number; end: number };
export type Tell =
  | { kind: "wait"; ms: number }
  | { kind: "pause"; ms: number; word: number }
  | { kind: "filler"; word: number }
  | { kind: "restart"; word: number }
  | { kind: "rushed"; wordsPerMinute: number }
  | { kind: "dodge"; name: string };
export type Reading = { tells: Tell[]; wobble: number; wordsPerMinute: number };

const LONG_WAIT_MS = 1200;
// Word times spread a little into the silence around them: in test recordings, a real
// half-second pause left a gap of about 400 ms, and flowing speech left about 10.
const LONG_PAUSE_MS = 350;
const RUSHED = 240;
const WEIGHT: Record<Tell["kind"], number> = { wait: 14, pause: 16, filler: 20, restart: 20, rushed: 18, dodge: 24 };

const plain = (text: string) => text.toLowerCase().normalize("NFD").replace(/[^a-z0-9 ]/g, "");
const isFiller = (text: string) => /^(u+h+|u+m+|e+r+m*|h+m+|a+h+|mm+)$/.test(plain(text));

/** Speech recognition spells names its own way, so "Fido" also counts as said if it heard "Fidoh". */
export function wasSaid(name: string, words: HeardWord[]): boolean {
  const spoken = plain(words.map((w) => w.text).join(" "));
  const wanted = plain(name);
  if (spoken.replaceAll(" ", "").includes(wanted.replaceAll(" ", ""))) return true;
  return spoken.split(" ").some((word) => word.length > 2 && wanted.length > 2 && distance(word.replace(/s$/, ""), wanted) <= (wanted.length > 5 ? 2 : 1));
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

export function readTells(words: HeardWord[], names: string[]): Reading {
  const tells: Tell[] = [];
  if (words.length === 0) return { tells, wobble: 0, wordsPerMinute: 0 };
  if (words[0].start >= LONG_WAIT_MS) tells.push({ kind: "wait", ms: Math.round(words[0].start) });
  let lastSaid = "";
  words.forEach((word, i) => {
    const before = words[i - 1];
    if (before && word.start - before.end >= LONG_PAUSE_MS) tells.push({ kind: "pause", ms: Math.round(word.start - before.end), word: i });
    if (isFiller(word.text)) tells.push({ kind: "filler", word: i });
    else {
      // "called, um, called" is a restart too, so an "um" in between doesn't count.
      const said = plain(word.text);
      if (/[a-z][-–—]$/i.test(word.text) || (said !== "" && said === lastSaid)) tells.push({ kind: "restart", word: i });
      lastSaid = said;
    }
  });
  const minutes = (words[words.length - 1].end - words[0].start) / 60_000;
  const wordsPerMinute = minutes > 0 ? Math.round(words.length / minutes) : 0;
  if (words.length >= 5 && wordsPerMinute >= RUSHED) tells.push({ kind: "rushed", wordsPerMinute });
  for (const name of names) if (!wasSaid(name, words)) tells.push({ kind: "dodge", name });

  // Each extra tell counts for less, and a very long pause counts for more.
  const raw = tells
    .map((t) => WEIGHT[t.kind] * ("ms" in t ? Math.min(2, t.ms / (t.kind === "wait" ? LONG_WAIT_MS : LONG_PAUSE_MS) / 1.5 + 0.34) : 1))
    .sort((x, y) => y - x)
    .reduce((sum, weight, i) => sum + weight / (1 + i * 0.25), 0);
  return { tells, wobble: Math.min(100, Math.round(8 + raw)), wordsPerMinute };
}

/** The detector calls it a lie from here up. */
export const LYING_FROM = 50;
