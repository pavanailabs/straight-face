import { useMutation } from "convex/react";
import { useState } from "react";
import { api } from "../../convex/_generated/api";
import type { RoomProps } from "../App";
import { getToken, goHome, goToRoom, messageFrom } from "../lib/session";
import { Lineup } from "./Lineup";

const CROWD = [
  { character: "vinnie", line: "" },
  { character: "marguerite", line: "" },
  { character: "pip", line: "" },
] as const;

const RANKS = [
  "They robbed you blind",
  "You trust pigeons too much",
  "You can be reasoned with",
  "Hard to fool",
  "Very hard to fool",
  "Nobody lies to you twice",
];

export function Final({ view, token }: RoomProps) {
  const start = useMutation(api.game.start);
  const createRoom = useMutation(api.game.createRoom);
  const [note, setNote] = useState("");
  const party = view.mode === "party";
  const me = view.players.find((p) => p.isMe)!;
  const ranked = [...view.players].sort((a, b) => b.score - a.score);
  const winners = ranked.filter((p) => p.score === ranked[0].score);
  const right = Math.round((me.right / view.roundCount) * 5);

  async function again() {
    try {
      if (party) await start({ code: view.code, token });
      else goToRoom(await createRoom({ token: getToken(), name: "You", mode: "solo" }));
    } catch (e) {
      setNote(messageFrom(e));
    }
  }
  async function share() {
    const text = `I found the honest one ${me.right} times out of ${view.roundCount} in Straight Face. Three faces, one fact, who's lying?`;
    const url = `${location.origin}${location.pathname}`;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else {
        await navigator.clipboard.writeText(`${text} ${url}`);
        setNote("Copied.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote("Couldn't share from this browser.");
    }
  }
  return (
    <main className="home">
      <Lineup cast={[...CROWD]} speaker={null} progress={0} verdicts={right >= 3 ? [false, false, false] : undefined} />
      <section className="pitch">
        <p className="label">{party ? "Final scores" : "Your result"}</p>
        <h1>{party ? (winners.length > 1 ? "It’s a tie" : `${winners[0].name} wins`) : `${me.right} out of ${view.roundCount}`}</h1>
        <p className="hook">{RANKS[right]}</p>
        {party && (
          <ol className="table">
            {ranked.map((p) => (
              <li key={p.id} className={p.isMe ? "me" : ""}>
                <span>{p.name}</span>
                <span>{p.right} right</span>
                <b>{p.score}</b>
              </li>
            ))}
          </ol>
        )}
        <div className="actions">
          {(!party || view.isHost) && <button className="button primary" onClick={() => void again()}>Play again</button>}
          <button className="button" onClick={() => void share()}>Share your result</button>
          <button className="button quiet" onClick={goHome}>Leave</button>
        </div>
        <p role="status" className="small">{note || (party && !view.isHost ? "The host can start another game." : "")}</p>
      </section>
    </main>
  );
}
