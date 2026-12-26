import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { read, write } from "./session";

// Phones only allow sound after a tap. The first tap anywhere unlocks one audio context,
// and every line plays through it, including rounds that somebody else starts.
let context: AudioContext | null = null;
let muted = read("muted") === "yes";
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
const state = (): SoundState => (muted ? "muted" : context?.state === "running" ? "on" : "blocked");

export function useSound(): SoundState {
  return useSyncExternalStore((l) => (listeners.add(l), () => void listeners.delete(l)), state);
}

export function toggleSound() {
  // When sound was only blocked, the tap itself has just unlocked it.
  if (state() !== "blocked") muted = !muted;
  write("muted", muted ? "yes" : "no");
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

export const LEVEL_MS = 40;

/** Loudness every 40 ms, scaled so the loudest part is 1. Moves mouths and the lie detector. */
export function levelsOf(sound: AudioBuffer): number[] {
  const data = sound.getChannelData(0);
  const size = Math.round((sound.sampleRate * LEVEL_MS) / 1000);
  const levels: number[] = [];
  for (let i = 0; i < data.length; i += size) {
    let sum = 0;
    const end = Math.min(data.length, i + size);
    for (let j = i; j < end; j++) sum += data[j] * data[j];
    levels.push(Math.sqrt(sum / (end - i)));
  }
  const top = Math.max(...levels, 0.02);
  return levels.map((x) => x / top);
}

export type Voice = { sound: AudioBuffer; levels: number[] };
export async function decode(data: ArrayBuffer): Promise<Voice> {
  const sound = await new OfflineAudioContext(1, 1, 44_100).decodeAudioData(data.slice(0));
  return { sound, levels: levelsOf(sound) };
}

/** Plays a voice from a tap and says how far in it is, or null when it isn't playing. */
export function usePlayback(voice: Voice | null) {
  const [ms, setMs] = useState<number | null>(null);
  const [played, setPlayed] = useState(false);
  const stop = useRef<() => void>(() => {});
  useEffect(() => () => stop.current(), []);
  const start = useCallback(() => {
    if (!voice) return;
    stop.current();
    unlock();
    const silence = play(voice.sound, 0);
    const began = performance.now();
    const length = voice.sound.duration * 1000;
    const timer = setInterval(() => {
      const now = performance.now() - began;
      if (now < length) return setMs(now);
      stop.current();
      setPlayed(true);
    }, 40);
    stop.current = () => {
      clearInterval(timer);
      silence();
      setMs(null);
      stop.current = () => {};
    };
    setMs(0);
  }, [voice]);
  return { ms, played, start, stop: () => stop.current() };
}

/** A gavel: two short wooden knocks, made here so there's nothing to download. */
export function knock() {
  if (!context || muted || context.state !== "running") return;
  for (const delay of [0, 0.17]) {
    const at = context.currentTime + delay;
    const tone = context.createOscillator();
    const volume = context.createGain();
    tone.type = "triangle";
    tone.frequency.setValueAtTime(330, at);
    tone.frequency.exponentialRampToValueAtTime(95, at + 0.09);
    volume.gain.setValueAtTime(0.7, at);
    volume.gain.exponentialRampToValueAtTime(0.001, at + 0.16);
    tone.connect(volume).connect(context.destination);
    tone.start(at);
    tone.stop(at + 0.18);
  }
}
