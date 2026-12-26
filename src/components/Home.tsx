import { useMutation, useQuery } from "convex/react";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { CharacterId } from "../../convex/content/rounds";
import { getName, getToken, goToRoom, goToStand, goToStatement, messageFrom, saveName } from "../lib/session";
import { Lineup } from "./Lineup";

// A taste of the game. The answers aren't here: you have to play for those.
const TEASER: { character: CharacterId; line: string }[] = [
  { character: "doug", line: "More dog licenses say Kevin than Fido. Trust me. I am a human man." },
  { character: "marguerite", line: "More dogs are called Max than Bella, darling. I buried a Max." },
  { character: "vinnie", line: "More dogs are called Batman than Chewbacca. I know a guy." },
];
const BEAT_MS = 4600;

export function Home() {
  const createRoom = useMutation(api.game.createRoom);
  const example = useQuery(api.stand.example, {});
  const [tick, setTick] = useState(0);
  const [form, setForm] = useState<"none" | "host" | "join">("none");
  const [name, setName] = useState(getName);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const timer = setInterval(() => setTick((t) => t + 1), 60);
    return () => clearInterval(timer);
  }, []);
  const elapsed = tick * 60;
  const speaker = Math.floor(elapsed / BEAT_MS) % 3;
  const progress = Math.min(1, (elapsed % BEAT_MS) / (BEAT_MS * 0.72));

  async function open(mode: "solo" | "party") {
    setBusy(true);
    setError("");
    try {
      if (mode === "party") saveName(name);
      goToRoom(await createRoom({ token: getToken(), name: mode === "party" ? name : "You", mode }));
    } catch (e) {
      setError(messageFrom(e));
      setBusy(false);
    }
  }
  function host(event: FormEvent) {
    event.preventDefault();
    void open("party");
  }
  function join(event: FormEvent) {
    event.preventDefault();
    if (/^[a-z]{4}$/i.test(code.trim())) goToRoom(code.trim().toUpperCase());
    else setError("Room codes are four letters.");
  }

  return (
    <main className="home">
      <Lineup cast={TEASER} speaker={speaker} progress={progress} />
      <section className="pitch">
        <h1>Straight Face</h1>
        <p className="hook">Lie to your friends in your own voice, with a raccoon’s face.</p>
        <p>
          Swear to something about New York, true or not. A joke lie detector marks every “um”, your friends vote, and the
          city’s own records expose you.
        </p>
        <div className="actions">
          <button className="button primary" onClick={() => goToStand()}>Take the stand</button>
          <button className="button" disabled={busy} onClick={() => void open("solo")}>Catch the liars</button>
          <button className="button" aria-expanded={form === "host"} onClick={() => setForm(form === "host" ? "none" : "host")}>
            Play with friends
          </button>
          <button className="button quiet" aria-expanded={form === "join"} onClick={() => setForm(form === "join" ? "none" : "join")}>
            I have a code
          </button>
        </div>
        {form === "host" && (
          <form className="inline-form" onSubmit={host}>
            <label htmlFor="name">Your name</label>
            <input id="name" value={name} onChange={(e) => setName(e.target.value)} maxLength={16} autoComplete="nickname" autoFocus required />
            <button className="button primary" disabled={busy}>Open a room</button>
          </form>
        )}
        {form === "join" && (
          <form className="inline-form" onSubmit={join}>
            <label htmlFor="code">Room code</label>
            <input id="code" className="code-input" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={4} autoComplete="off" autoCapitalize="characters" autoFocus required />
            <button className="button primary">Join</button>
          </form>
        )}
        <p className="error" role="alert">{error}</p>
        <p className="small">
          Free, no sign-up. {example && <button className="link" onClick={() => goToStatement(example)}>Hear somebody else’s first</button>}
        </p>
      </section>
    </main>
  );
}
