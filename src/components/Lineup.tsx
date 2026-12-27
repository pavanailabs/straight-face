import type { CharacterId } from "../../convex/content/rounds";
import { CAST, type Mood } from "../lib/cast";
import { Puppet } from "./Puppet";

type Props = {
  cast: { character: CharacterId; line: string }[];
  /** Who is talking, or null when nobody is. */
  speaker: number | null;
  /** How far through the line they are, from 0 to 1. */
  progress: number;
  /** Set at the reveal, one at a time. */
  verdicts?: (boolean | null)[];
  myPosition?: number | null;
  /** Written on the wall whenever nobody is talking. */
  headline?: string;
};

/** Movement for lines without a recorded voice: up and down with each syllable or so. */
export function mouthAt(line: string, progress: number) {
  if (progress <= 0 || progress >= 1) return 0;
  const beat = progress * line.length * 0.42;
  const open = Math.abs(Math.sin(beat * 1.7)) * 0.65 + Math.abs(Math.sin(beat * 0.61)) * 0.35;
  // Nobody talks through a full stop.
  return /[.!?,]/.test(line[Math.floor(progress * line.length)] ?? "") ? 0 : open;
}

export function Lineup({ cast, speaker, progress, verdicts, myPosition, headline }: Props) {
  const line = speaker === null ? "" : cast[speaker].line;
  const words = line.split(" ");
  const said = Math.ceil(progress * words.length);
  return (
    <section className="wall" aria-label="The line-up">
      <div className="bubble-row" data-speaker={speaker ?? "none"}>
        {headline !== undefined && speaker === null && <h1 className="headline" aria-live="polite" key={headline}>{headline}</h1>}
        {speaker !== null && (
          <p className="bubble" key={speaker}>
            <span className="visually-hidden" aria-live="polite">{`${CAST[cast[speaker].character].name}: ${line}`}</span>
            <span aria-hidden="true">
              {words.map((word, i) => (
                <span key={i} className={i < said ? "said" : "unsaid"}>{word} </span>
              ))}
            </span>
          </p>
        )}
      </div>
      <ol className="suspects">
        {cast.map(({ character }, i) => {
          const verdict = verdicts?.[i] ?? null;
          const talking = speaker === i;
          const mood: Mood = verdict === null ? (talking ? "talking" : "idle") : verdict ? "honest" : "caught";
          return (
            <li key={character} className={`suspect ${character} ${talking ? "talking" : ""} ${verdict === false ? "caught" : ""}`}>
              <span className="frame"><Puppet id={character} mood={mood} open={talking ? mouthAt(line, progress) : 0} /></span>
              {verdict !== null && <span className={verdict ? "stamp honest" : "stamp liar"}>{verdict ? "Honest" : "Liar"}</span>}
              <span className={myPosition === i ? "placard mine" : "placard"}>
                <b>{i + 1}</b> {CAST[character].name}
              </span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
