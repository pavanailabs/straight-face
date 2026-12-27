import { ConvexError } from "convex/values";
import { useSyncExternalStore } from "react";

// Private windows can refuse storage. The game still works; a refresh just forgets you.
const memory = new Map<string, string>();
export function read(key: string) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}
export function write(key: string, value: string) {
  memory.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {}
}

export function getToken(): string {
  let token = read("sf-token");
  if (!token) {
    token = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, "0")).join("");
    write("sf-token", token);
  }
  return token;
}
export const getName = () => read("sf-name") ?? "";
export const saveName = (name: string) => write("sf-name", name.trim());

// The link given to judges ends in #/judges. It's remembered, because films are set aside for them.
const noticeJudge = () => location.hash === "#/judges" && write("sf-judge", "yes");
if (typeof location !== "undefined") {
  noticeJudge();
  addEventListener("hashchange", noticeJudge);
}
export const isJudge = () => read("sf-judge") === "yes";

export type Route = { page: "home" } | { page: "room"; code: string } | { page: "stand"; roomCode?: string } | { page: "statement"; slug: string };

/** Links look like #/BKTR, #/stand or #/s/abc, because GitHub Pages can't route real paths. */
export function useRoute(): Route {
  const hash = useSyncExternalStore(
    (changed) => {
      addEventListener("hashchange", changed);
      return () => removeEventListener("hashchange", changed);
    },
    () => location.hash,
  );
  const room = /^#\/([A-Za-z]{4})$/.exec(hash);
  if (room) return { page: "room", code: room[1].toUpperCase() };
  const stand = /^#\/stand(?:\/([A-Z]{4}))?$/.exec(hash);
  if (stand) return { page: "stand", roomCode: stand[1] };
  const statement = /^#\/s\/([a-z0-9]{14})$/.exec(hash);
  if (statement) return { page: "statement", slug: statement[1] };
  return { page: "home" };
}
export const goToRoom = (code: string) => void (location.hash = `/${code}`);
export const goHome = () => void (location.hash = "/");
export const goToStand = (roomCode?: string) => void (location.hash = roomCode ? `/stand/${roomCode}` : "/stand");
export const goToStatement = (slug: string) => void (location.hash = `/s/${slug}`);
export const linkTo = (path: string) => `${location.origin}${location.pathname}#/${path}`;

/** Opens the phone's share sheet, or copies the link. Returns what to tell the player. */
export async function share(text: string, url: string): Promise<string> {
  try {
    if (navigator.share) {
      await navigator.share({ text, url });
      return "";
    }
    await navigator.clipboard.writeText(`${text} ${url}`);
    return "Copied. Paste it to somebody you'd like to fool.";
  } catch (e) {
    return (e as Error).name === "AbortError" ? "" : url;
  }
}

export function messageFrom(error: unknown): string {
  if (error instanceof ConvexError && typeof error.data === "string") return error.data;
  return "That didn't work. Check your connection and try again.";
}
