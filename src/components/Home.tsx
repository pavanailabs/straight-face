import { useMutation, useQuery } from "convex/react";
import { useEffect, useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { CharacterId } from "../../convex/content/rounds";
import type { Clip } from "../../shared/clip";
import { getName, getToken, goToRoom, goToStand, goToStatement, isJudge, messageFrom, saveName } from "../lib/session";
import { Booth } from "./Booth";
import { CAST } from "../lib/cast";
import { Puppet } from "./Puppet";
import { SelfPlaying } from "./Film";
import { SoundButton } from "./Interview";
import { Lineup } from "./Lineup";
import { Choice } from "./Choice";
import { Help } from "./Help";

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
  const front = useQuery(api.stand.front, { reserved: isJudge() });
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
      <Help />
      {front?.film ? <Opening {...front.film} quiet={busy} /> : <Lineup cast={TEASER} speaker={speaker} progress={progress} />}
      <section className="pitch">
        <h1>Straight Face</h1>
        <p className="hook">Lie to your friends in your own voice, with a raccoon’s face.</p>
        <p>
          {front?.filming
            ? "Swear to something about New York, true or not. An animal says it on film in your voice, and one “um” is enough to make it sweat. Your friends vote, and the city’s own records expose you."
            : "Swear to something about New York, true or not. A joke lie detector marks every “um”, your friends vote, and the city’s own records expose you."}
        </p>
        <div className="actions">
          <button className="button primary speak" onClick={() => goToStand()}>
            <Choice name="Take the stand" what="Speak and record your own lie" mic />
          </button>
          {/* The whole game in half a minute, for anyone who'd rather not speak yet. */}
          {example && (
            <button className="button speak watch" onClick={() => goToStatement(example)}>
              <Choice name="Watch an example first" what="See a film, vote, get the verdict. No microphone" play />
            </button>
          )}
          <button className="button" disabled={busy} onClick={() => void open("solo")}>
            <Choice name="Catch the liars" what="Just listen and vote" />
          </button>
          <button className="button" aria-expanded={form === "host"} onClick={() => setForm(form === "host" ? "none" : "host")}>
            <Choice name="Play with friends" what="Vote together" />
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
          Free, no sign-up.
          {isJudge() && " You came through the judges’ link, so films are set aside for you."}
        </p>
      </section>
    </main>
  );
}

/** The first thing anyone sees: one of the liars, on film. */
function Opening({ character, line, clip, quiet }: { character: CharacterId; line: string; clip: Clip; quiet: boolean }) {
  const [ms, setMs] = useState(0);
  const words = line.split(" ");
  return (
    <section className="opening" aria-label={`${CAST[character].name} speaks`}>
      <Booth character={character} mood="talking" open={0} label={CAST[character].name} film={<SelfPlaying clip={clip} fallback={<Puppet id={character} />} onTime={setMs} loop quiet={quiet} />} />
      <p className="caption">
        <span className="visually-hidden">{`${CAST[character].name}: ${line}`}</span>
        <span aria-hidden="true">{words.map((word, i) => <span key={i} className={(clip.words[i]?.[0] ?? 0) <= ms ? "said" : "unsaid"}>{word} </span>)}</span>
      </p>
      <SoundButton />
    </section>
  );
}
