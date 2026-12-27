import type { ReactNode } from "react";
import type { CharacterId } from "../../convex/content/rounds";
import { CAST, type Mood } from "../lib/cast";
import { Puppet } from "./Puppet";

type Props = {
  character: CharacterId;
  mood: Mood;
  open: number;
  verdict?: boolean;
  /** Replaces the photograph when there's a film. */
  film?: ReactNode;
  label: ReactNode;
  mine?: boolean;
};

/** The frame every close-up happens in. */
export function Booth({ character, mood, open, verdict, film, label, mine }: Props) {
  return (
    <div className={`booth ${character} ${verdict === false ? "caught" : ""}`} aria-label={CAST[character].name}>
      {film ?? <Puppet id={character} mood={mood} open={open} />}
      {verdict !== undefined && <span className={verdict ? "stamp honest" : "stamp liar"}>{verdict ? "Honest" : "Liar"}</span>}
      <span className={mine ? "placard mine" : "placard"}>{label}</span>
    </div>
  );
}
