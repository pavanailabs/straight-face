import { useMutation, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import type { CharacterId } from "../../convex/content/rounds";
import { lineLengthMs } from "../../shared/timeline";
import type { RoomProps } from "../App";
import { getToken, goHome, goToRoom, goToStand, goToStatement, linkTo, messageFrom, share } from "../lib/session";
import { CAST } from "../lib/cast";
import { Lineup } from "./Lineup";
import { Choice } from "./Choice";
import { Help } from "./Help";

// One verdict for each number right, and who delivers it.
const RANKS: { title: string; character: CharacterId; line: string }[] = [
  { title: "A pigeon owns your house now", character: "vinnie", line: "Best customer I ever had. Lovely kitchen, by the way." },
  { title: "You’d buy a bridge from a rat", character: "marguerite", line: "Darling, are you single? I'm between husbands." },
  { title: "Doug considers you a friend", character: "doug", line: "We should have lunch, as men. I know a good bin." },
  { title: "Hard to fool, easy to distract", character: "pip", line: "You got three! Is that good? It feels like a lot! I need to sit down!" },
  { title: "The pigeon is avoiding you", character: "vinnie", line: "You a cop? You gotta tell me if you're a cop." },
  { title: "Ms. Biscuit is offering you a job", character: "biscuit", line: "You're hired. Don't touch the register. Don't touch me." },
];
const EXTRAS: CharacterId[] = ["marguerite", "doug", "pip"];

export function Final({ view, token }: RoomProps) {
  const start = useMutation(api.game.start);
  const createRoom = useMutation(api.game.createRoom);
  const [note, setNote] = useState("");
  const party = view.mode === "party";
  const me = view.players.find((p) => p.isMe)!;
  const ranked = [...view.players].sort((a, b) => b.score - a.score);
  const winners = ranked.filter((p) => p.score === ranked[0].score);
  const rank = RANKS[Math.round((me.right / view.roundCount) * 5)];
  const [left, side] = EXTRAS.filter((c) => c !== rank.character);
  const cast = [left, rank.character, side].map((character) => ({ character, line: rank.line }));
  const [spoken, setSpoken] = useState(0);
  const length = lineLengthMs(rank.line);
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => {
      const now = performance.now() - started - 500;
      setSpoken(Math.max(0, now / length));
      if (now > length) clearInterval(timer);
    }, 50);
    return () => clearInterval(timer);
  }, [length]);

  async function again() {
    try {
      if (party) await start({ code: view.code, token });
      else goToRoom(await createRoom({ token: getToken(), name: "You", mode: "solo" }));
    } catch (e) {
      setNote(messageFrom(e));
    }
  }
  const result = `I found the honest one ${me.right} times out of ${view.roundCount} in Straight Face. Can you?`;
  const onTheStand = useQuery(api.stand.inRoom, party ? { code: view.code, token } : "skip") ?? [];
  return (
    <main className="home">
      <Help />
      <Lineup cast={cast} speaker={spoken > 0 ? 1 : null} progress={Math.min(1, spoken)} />
      <section className="pitch">
        <p className="label">{party ? "Final scores" : "Your result"}</p>
        <h1>{party ? (winners.length > 1 ? "It’s a tie" : `${winners[0].name} wins`) : `${me.right} out of ${view.roundCount}`}</h1>
        <p className="hook">{rank.title}</p>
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
        {onTheStand.length > 0 && (
          <ul className="witnesses" aria-label="On the stand">
            {onTheStand.map((s) => (
              <li key={s.slug}>
                <button className="button" onClick={() => goToStatement(s.slug)}>{s.isMine ? "Your statement" : `${s.name} swears it’s true, through ${CAST[s.character].name}`}</button>
              </li>
            ))}
          </ul>
        )}
        <div className="actions">
          <button className="button primary speak" onClick={() => goToStand(party ? view.code : undefined)}>
            <Choice name="Now you take the stand" what={party ? "Record a lie, and this room votes on it" : "Speak and record your own lie"} mic />
          </button>
          {(!party || view.isHost) && <button className="button" onClick={() => void again()}>Play again</button>}
          <button className="button quiet" onClick={() => void share(result, linkTo("")).then(setNote)}>Share your result</button>
          <button className="button quiet" onClick={goHome}>Leave</button>
        </div>
        <p role="status" className="small">{note || (party && !view.isHost ? "The host can start another game." : "")}</p>
      </section>
    </main>
  );
}
