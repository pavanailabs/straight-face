import { useSyncExternalStore } from "react";

// Phones only allow sound after a tap. The first tap anywhere unlocks one audio context,
// and every line plays through it, including rounds that somebody else starts.
let context: AudioContext | null = null;
let muted = localStorage.getItem("muted") === "yes";
const listeners = new Set<() => void>();
const changed = () => listeners.forEach((l) => l());

function unlock() {
  if (!context) {
    context = new AudioContext();
    context.onstatechange = changed;
    // Otherwise an iPhone's silent switch also silences the game.
    const session = (navigator as { audioSession?: { type: string } }).audioSession;
    if (session) session.type = "playback";
  }
  if (context.state !== "running") void context.resume().then(changed, () => {});
}

export function listenForFirstTap() {
  for (const event of ["touchend", "click", "keydown"]) addEventListener(event, unlock, { capture: true, passive: true });
}

export type SoundState = "on" | "muted" | "blocked";
const read = (): SoundState => (muted ? "muted" : context?.state === "running" ? "on" : "blocked");

export function useSound(): SoundState {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), read);
}

export function toggleSound() {
  // When sound was only blocked, the tap itself has just unlocked it.
  if (read() !== "blocked") muted = !muted;
  localStorage.setItem("muted", muted ? "yes" : "no");
  changed();
}

/** Plays from `offsetMs` and returns a function that stops it. */
export function play(sound: AudioBuffer, offsetMs: number): () => void {
  if (!context || offsetMs >= sound.duration * 1000) return () => {};
  const source = context.createBufferSource();
  source.buffer = sound;
  source.connect(context.destination);
  source.start(0, Math.max(0, offsetMs / 1000));
  return () => source.stop();
}
