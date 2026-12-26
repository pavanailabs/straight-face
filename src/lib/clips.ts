import { useEffect, useState } from "react";
import type { ClipFile } from "../../shared/clip";
import { decode, type Voice } from "./sound";

export type LoadedClip = Voice & { video: string | null };
const cache = new Map<string, Promise<LoadedClip>>();

async function get(path: string) {
  const response = await fetch(`${import.meta.env.BASE_URL}clips/${path}`);
  if (!response.ok) throw new Error(`${path}: ${response.status}`);
  return response;
}

/** Downloads a clip once and keeps it, so it can start on time. */
export function loadClip({ file, film }: ClipFile): Promise<LoadedClip> {
  let clip = cache.get(file);
  if (!clip) {
    clip = Promise.all([
      film ? get(`${file}.mp4`).then(async (r) => URL.createObjectURL(await r.blob())) : null,
      get(`${file}.mp3`).then(async (r) => decode(await r.arrayBuffer())),
    ]).then(([video, voice]) => ({ video, ...voice }));
    clip.catch(() => cache.delete(file));
    cache.set(file, clip);
  }
  return clip;
}

/** The clip once it's ready. Until then, or if it can't load, the drawn character speaks instead. */
export function useClip(source: ClipFile | undefined): LoadedClip | null {
  const { file, film = false } = source ?? {};
  const [loaded, setLoaded] = useState<{ file: string; clip: LoadedClip } | null>(null);
  useEffect(() => {
    if (!file) return;
    let live = true;
    loadClip({ file, film }).then(
      (clip) => live && setLoaded({ file, clip }),
      () => {},
    );
    return () => void (live = false);
  }, [file, film]);
  return loaded && loaded.file === file ? loaded.clip : null;
}

/** Fetches clips one after another, in the order they'll be needed. */
export function usePreload(files: (ClipFile | undefined)[]) {
  const list = JSON.stringify(files.filter((f) => f !== undefined).map(({ file, film }) => ({ file, film })));
  useEffect(() => {
    let live = true;
    void (async () => {
      for (const file of JSON.parse(list) as ClipFile[]) if (live) await loadClip(file).catch(() => {});
    })();
    return () => void (live = false);
  }, [list]);
}
