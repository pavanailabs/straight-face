import { useId } from "react";
import type { HeardWord, Tell } from "../../shared/tells";
import { LEVEL_MS } from "../lib/sound";

const WIDTH = 1000;
const HEIGHT = 170;
const MIDDLE = 112;

type Props = {
  /** Loudness every 40 ms, from 0 to 1. */
  levels: number[];
  totalMs: number;
  /** How much of the chart has been drawn. */
  ms: number;
  words?: HeardWord[];
  tells?: Tell[];
};

function marksFor(words: HeardWord[], tells: Tell[]) {
  return tells.flatMap((tell) => {
    if (tell.kind === "wait") return [{ at: tell.ms / 2, text: `${(tell.ms / 1000).toFixed(1)} s` }];
    if (tell.kind === "pause") return [{ at: words[tell.word].start - tell.ms / 2, text: `${(tell.ms / 1000).toFixed(1)} s` }];
    if (tell.kind === "filler") return [{ at: words[tell.word].start, text: words[tell.word].text.toLowerCase().replace(/[^a-z]/g, "") }];
    if (tell.kind === "restart") return [{ at: words[tell.word].start, text: "again?" }];
    return [];
  });
}

/** The joke lie detector's paper. The line is the real loudness of the voice. */
export function Polygraph({ levels, totalMs, ms, words = [], tells = [] }: Props) {
  const clip = useId();
  const x = (time: number) => (time / totalMs) * WIDTH;
  const path = levels.map((level, i) => `${i === 0 ? "M" : "L"}${x(i * LEVEL_MS).toFixed(1)} ${(MIDDLE - (i % 2 ? 1 : -0.72) * (2 + level * 66)).toFixed(1)}`).join("");
  // A label that would touch the one before it goes to the bottom of the chart instead.
  let lastTop = -Infinity;
  const marks = marksFor(words, tells)
    .sort((a, b) => a.at - b.at)
    .map((mark) => {
      const low = x(mark.at) - lastTop < 95;
      if (!low) lastTop = x(mark.at);
      return { ...mark, low };
    });
  return (
    <svg className="polygraph" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label={marks.length ? `Lie detector chart with marks: ${marks.map((m) => m.text).join(", ")}` : "Lie detector chart"}>
      <defs>
        <clipPath id={clip}>
          <rect width={Math.max(0, Math.min(WIDTH, x(ms)))} height={HEIGHT} />
        </clipPath>
        <pattern id={`${clip}g`} width="25" height="24.3" patternUnits="userSpaceOnUse">
          <path d="M25 0H0V24.3" fill="none" stroke="#f3c9c4" strokeWidth="1.5" />
        </pattern>
      </defs>
      <rect width={WIDTH} height={HEIGHT} fill="#fff" />
      <rect width={WIDTH} height={HEIGHT} fill={`url(#${clip}g)`} />
      <path d={path} clipPath={`url(#${clip})`} fill="none" stroke="#17162b" strokeWidth="4" strokeLinejoin="round" />
      {marks.map(
        (mark, i) =>
          mark.at <= ms && (
            <g key={i} className="mark" transform={`translate(${Math.min(WIDTH - 60, Math.max(60, x(mark.at)))} 0)`}>
              <path d={mark.low ? "M0 10V130" : "M0 48V160"} stroke="#e23a2e" strokeWidth="4" strokeDasharray="9 7" />
              <text x="0" y={mark.low ? 162 : 36} textAnchor="middle" fontSize="34" fontWeight="700" fill="#c4281d">{mark.text}</text>
            </g>
          ),
      )}
    </svg>
  );
}
