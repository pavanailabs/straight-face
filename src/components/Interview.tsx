import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CharacterId } from "../../convex/content/rounds";
import type { Clip } from "../../shared/clip";
import { useClip } from "../lib/clips";
import { LEVEL_MS, play, useSound } from "../lib/sound";
import { Booth } from "./Booth";
import { CAST } from "../lib/cast";
import { puppetPicture } from "./Puppet";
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
  const loaded = useClip(clip);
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
      <Booth
        character={character}
        mood={mood}
        open={loaded ? (started ? (loaded.levels[Math.floor(ms / LEVEL_MS)] ?? 0) : 0) : speaking ? mouthAt(line, progress) : 0}
        verdict={verdict}
        mine={mine}
        label={<><b>{number}</b> {CAST[character].name}</>}
        film={loaded?.video && !unplayable ? <video ref={video} src={loaded.video} onError={() => setUnplayable(true)} poster={puppetPicture(character, mood)} muted playsInline preload="auto" /> : undefined}
      />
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
