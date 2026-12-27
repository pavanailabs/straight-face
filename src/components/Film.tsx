import { useEffect, useRef, useState, type ReactNode } from "react";
import type { CharacterId } from "../../convex/content/rounds";
import type { Clip } from "../../shared/clip";
import { useClip } from "../lib/clips";
import { play, useSound } from "../lib/sound";
import { CAST } from "../lib/cast";
import { Puppet } from "./Puppet";

/** A saved film that plays by itself: silently until there's been a tap, and with its voice after. */
export function SelfPlaying({ clip, fallback, onTime, loop = false, quiet = false }: { clip: Clip; fallback: ReactNode; onTime?: (ms: number) => void; loop?: boolean; quiet?: boolean }) {
  const loaded = useClip(clip);
  const sound = useSound();
  const video = useRef<HTMLVideoElement>(null);
  const tell = useRef(onTime);
  tell.current = onTime;
  const [turn, setTurn] = useState(0);

  useEffect(() => {
    const element = video.current;
    if (!loaded || !element) return;
    element.currentTime = 0;
    element.play().catch(() => {});
    const timer = setInterval(() => tell.current?.(element.currentTime * 1000), 60);
    return () => clearInterval(timer);
  }, [loaded, turn]);
  useEffect(() => {
    if (loaded && sound === "on" && !quiet) return play(loaded.sound, (video.current?.currentTime ?? 0) * 1000);
  }, [loaded, sound, turn, quiet]);

  if (!loaded?.video) return fallback;
  return <video ref={video} src={loaded.video} muted playsInline preload="auto" onEnded={() => loop && setTimeout(() => setTurn((t) => t + 1), 1400)} />;
}

/** Seconds until the film should be ready, or null when Hedra hasn't said. */
function useTimeLeft(readyAt: number | null) {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return readyAt === null ? null : Math.round((readyAt - now) / 1000);
}

/** Hedra's times are a guide, so this rounds them instead of counting down to the second. */
export function TimeLeft({ readyAt }: { readyAt: number | null }) {
  const left = useTimeLeft(readyAt);
  if (left === null) return <>Usually under a minute.</>;
  if (left < 8) return <>Any moment now.</>;
  if (left < 55) return <>About {Math.ceil(left / 10) * 10} seconds left.</>;
  return <>About {Math.ceil(left / 60)} {left > 60 ? "minutes" : "minute"} left.</>;
}

/** What a friend sees when they open the link before the film is finished. */
export function InMakeUp({ character, name, readyAt, skip }: { character: CharacterId; name: string; readyAt: number | null; skip: () => void }) {
  const who = CAST[character].name;
  return (
    <main className="notice" aria-live="polite">
      <div className={`booth ${character} waiting`}><Puppet id={character} /><span className="slate" aria-hidden="true" /></div>
      <h1>{who} is getting into character</h1>
      <p>{who} is being filmed saying what {name} swore to, in {name}’s own voice. <TimeLeft readyAt={readyAt} /></p>
      <p className="small">It starts here by itself. Or <button className="link" onClick={skip}>hear it without the film</button>.</p>
    </main>
  );
}
