import { useEffect, useState } from "react";

export type LoadedClip = { video: string; sound: AudioBuffer };
const cache = new Map<string, Promise<LoadedClip>>();

async function get(path: string) {
  const response = await fetch(`${import.meta.env.BASE_URL}clips/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

/** Downloads a clip once and keeps it, so it can start on time. */
export function loadClip(file: string): Promise<LoadedClip> {
  let clip = cache.get(file);
  if (!clip) {
    clip = Promise.all([
      get(`${file}.mp4`).then(async (r) => URL.createObjectURL(await r.blob())),
      // This kind of context can decode before the player has tapped anything.
      get(`${file}.mp3`).then(async (r) => new OfflineAudioContext(1, 1, 44_100).decodeAudioData(await r.arrayBuffer())),
    ]).then(([video, sound]) => ({ video, sound }));
    clip.catch(() => cache.delete(file));
    cache.set(file, clip);
  }
  return clip;
}

/** The clip once it's ready. Until then, or if it can't load, the drawn character speaks instead. */
export function useClip(file: string | undefined): LoadedClip | null {
  const [loaded, setLoaded] = useState<{ file: string; clip: LoadedClip } | null>(null);
  useEffect(() => {
    if (!file) return;
    let live = true;
    loadClip(file).then(
      (clip) => live && setLoaded({ file, clip }),
      () => {},
    );
    return () => void (live = false);
  }, [file]);
  return loaded && loaded.file === file ? loaded.clip : null;
}

/** Fetches clips one after another, in the order they'll be needed. */
export function usePreload(files: (string | undefined)[]) {
  const list = files.filter((f) => f !== undefined).join();
  useEffect(() => {
    let live = true;
    void (async () => {
      for (const file of list ? list.split(",") : []) if (live) await loadClip(file).catch(() => {});
    })();
    return () => void (live = false);
  }, [list]);
}
