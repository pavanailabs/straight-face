import { useMutation } from "convex/react";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { CharacterId } from "../../convex/content/rounds";
import { lineLengthMs } from "../../shared/timeline";
import type { RoomProps, View } from "../App";
import { getName, messageFrom, saveName } from "../lib/session";
import { Lineup } from "./Lineup";
import { Help } from "./Help";

const WAITING: { character: CharacterId; line: string }[] = [
  { character: "biscuit", line: "Take your time. I live here." },
  { character: "pip", line: "Is it starting? Did it start? Did I miss it?" },
  { character: "doug", line: "I am also waiting, with my normal human patience." },
];
const BEAT_MS = 5200;

/** The suspects make small talk until the game starts. */
function WaitingRoom() {
  const [at, setAt] = useState(0);
  useEffect(() => {
    const started = performance.now();
    const timer = setInterval(() => setAt(performance.now() - started), 60);
    return () => clearInterval(timer);
  }, []);
  const speaker = Math.floor(at / BEAT_MS) % 3;
  const progress = Math.min(1, (at % BEAT_MS) / lineLengthMs(WAITING[speaker].line));
  return <Lineup cast={WAITING} speaker={speaker} progress={progress} />;
}

export function Join({ view, token }: RoomProps) {
  const joinRoom = useMutation(api.game.joinRoom);
  const [name, setName] = useState(getName);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function join(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      saveName(name);
      await joinRoom({ code: view.code, token, name });
    } catch (e) {
      setError(messageFrom(e));
      setBusy(false);
    }
  }
  const host = view.players.find((p) => p.isHost)?.name;
  return (
    <main className="home">
      <WaitingRoom />
      <section className="pitch">
        <h1>{host ? `${host} wants you to spot a liar` : "Can you spot a liar?"}</h1>
        <p>Three characters each swear something is true. Two are lying. Pick the honest one.</p>
        <form className="inline-form" onSubmit={join}>
          <label htmlFor="name">Your name</label>
          <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} autoComplete="nickname" autoFocus required />
          <button className="button primary" disabled={busy}>Join room {view.code}</button>
        </form>
        <p className="error" role="alert">{error}</p>
      </section>
    </main>
  );
}

export function Lobby({ view, token }: RoomProps) {
  const start = useMutation(api.game.start);
  const [note, setNote] = useState("");
  const link = `${location.origin}${location.pathname}#/${view.code}`;
  async function share() {
    try {
      if (navigator.share) await navigator.share({ title: "Straight Face", text: "Bet you can't spot the liar.", url: link });
      else {
        await navigator.clipboard.writeText(link);
        setNote("Link copied.");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") setNote(link);
    }
  }
  return (
    <main className="home">
      <Help />
      <WaitingRoom />
      <section className="pitch">
        <p className="label">Room code</p>
        <h1 className="big-code" aria-label={view.code.split("").join(" ")}>{view.code}</h1>
        <Roster view={view} />
        <div className="actions">
          {view.isHost && (
            <button className="button primary" onClick={() => start({ code: view.code, token }).catch((e) => setNote(messageFrom(e)))}>
              {view.players.length > 1 ? "Start the game" : "Start without waiting"}
            </button>
          )}
          <button className="button" onClick={() => void share()}>Invite friends</button>
        </div>
        <p role="status" className="small">
          {note || (view.isHost ? "Everyone listens and votes on their own phone. After the game, each of you can record a lie." : "Waiting for the host to start.")}
        </p>
      </section>
    </main>
  );
}

function Roster({ view }: { view: View }) {
  return (
    <ul className="roster" aria-label="Players">
      {view.players.map((p) => (
        <li key={p.id} className="chip" data-colour={p.colour % 6}>{p.name}{p.isMe ? " (you)" : ""}</li>
      ))}
    </ul>
  );
}
