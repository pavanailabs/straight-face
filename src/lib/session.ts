import { ConvexError } from "convex/values";
import { useSyncExternalStore } from "react";

// Private windows can refuse storage. The game still works; a refresh just forgets you.
const memory = new Map<string, string>();
function read(key: string) {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}
function write(key: string, value: string) {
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

/** Room links look like #/BKTR, because GitHub Pages can't route real paths. */
export function useRoomCode(): string | null {
  const hash = useSyncExternalStore(
    (changed) => {
      addEventListener("hashchange", changed);
      return () => removeEventListener("hashchange", changed);
    },
    () => location.hash,
  );
  return /^#\/([A-Za-z]{4})$/.exec(hash)?.[1].toUpperCase() ?? null;
}
export const goToRoom = (code: string) => void (location.hash = `/${code}`);
export const goHome = () => void (location.hash = "/");

export function messageFrom(error: unknown): string {
  if (error instanceof ConvexError && typeof error.data === "string") return error.data;
  return "That didn't work. Check your connection and try again.";
}
