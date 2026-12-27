import type { CSSProperties } from "react";
import type { CharacterId } from "../../convex/content/rounds";
import { CAST, type Mood } from "../lib/cast";

export const puppetPicture = (id: CharacterId, mood: Mood = "idle") => `${import.meta.env.BASE_URL}puppets/${id}-${mood === "caught" ? "caught" : "calm"}.jpg`;

type Props = {
  id: CharacterId;
  mood?: Mood;
  /** How loud the voice is right now, from 0 to 1. Without a film, the puppet bobs along to it. */
  open?: number;
};

/** A suspect's photograph: the same one their films start from. */
export function Puppet({ id, mood = "idle", open = 0 }: Props) {
  return (
    <img
      className={`puppet is-${mood}`}
      src={puppetPicture(id, mood)}
      alt={`${CAST[id].name}, ${CAST[id].species}`}
      width={480}
      height={642}
      draggable={false}
      style={{ "--open": open.toFixed(2) } as CSSProperties}
    />
  );
}
