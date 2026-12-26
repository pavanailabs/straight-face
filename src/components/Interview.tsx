import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CharacterId } from "../../convex/content/rounds";
import type { Clip } from "../../shared/clip";
import { useClip } from "../lib/clips";
import { play, useSound } from "../lib/sound";
import { CAST, Character } from "./Character";
import { mouthAt } from "./Lineup";

type Props = {
  character: CharacterId;
  number: number;
  line: string;
  clip?: Clip;
  /** How far through the line they are, from 0 to 1. */
  progress: number;
  /** Set once the truth is out. */
  verdict?: boolean;
  mine?: boolean;
  children?: ReactNode;
};

/** One suspect, up close, while they talk. */
export function Interview({ character, number, line, clip, progress, verdict, mine, children }: Props) {
  const ms = progress * (clip?.ms ?? 0);
  const loaded = useClip(clip?.file);
  const sound = useSound();
  const video = useRef<HTMLVideoElement>(null);
  const [unplayable, setUnplayable] = useState(false);
  const now = useRef(ms);
  now.current = ms;
  const started = progress > 0;

  useEffect(() => {
    const element = video.current;
    if (!element || !started) return;
    element.currentTime = now.current / 1000;
    element.play().catch(() => {});
    return () => element.pause();
  }, [loaded, started, unplayable]);
  useEffect(() => {
    if (loaded && started && sound === "on") return play(loaded.sound, now.current);
  }, [loaded, started, sound]);

  const words = line.split(" ");
  const said = clip?.words.length === words.length ? clip.words.filter(([start]) => started && start <= ms).length : Math.ceil(progress * words.length);
  const speaking = clip ? clip.words.some(([start, end]) => ms >= start && ms <= end) : true;
  const mood = verdict === undefined ? "talking" : verdict ? "honest" : "caught";
  return (
    <section className="stage" aria-label={`${CAST[character].name} speaks`}>
      <div className={`booth ${character} ${verdict === false ? "caught" : ""}`}>
        {loaded && !unplayable ? (
          <video ref={video} src={loaded.video} onError={() => setUnplayable(true)} muted playsInline preload="auto" aria-label={`${CAST[character].name}, ${CAST[character].species}`} />
        ) : (
          <Character id={character} mood={mood} open={speaking ? mouthAt(line, progress) : 0} />
        )}
        {verdict !== undefined && <span className={verdict ? "stamp honest" : "stamp liar"}>{verdict ? "Honest" : "Liar"}</span>}
        <span className={mine ? "placard mine" : "placard"}>
          <b>{number}</b> {CAST[character].name}
        </span>
      </div>
      <div className="testimony">
        <p className="caption">
          <span className="visually-hidden" aria-live="polite">{`${CAST[character].name}: ${line}`}</span>
          <span aria-hidden="true">
            {words.map((word, i) => (
              <span key={i} className={i < said ? "said" : "unsaid"}>{word} </span>
            ))}
          </span>
        </p>
        {children}
      </div>
    </section>
  );
}

export function SoundButton() {
  const sound = useSound();
  return <span className={`sound ${sound}`}>{sound === "on" ? "Sound on" : sound === "muted" ? "Sound off" : "Tap for sound"}</span>;
}
