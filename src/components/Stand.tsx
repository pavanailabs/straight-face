import { useAction, useQuery } from "convex/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "../../convex/_generated/api";
import type { CharacterId } from "../../convex/content/rounds";
import { TOPICS, sentenceFor, sqlFor, type StandClaim, type TopicId } from "../../shared/claims";
import { record, type Recorder } from "../lib/recorder";
import { getName, getToken, goHome, goToRoom, goToStatement, isJudge, messageFrom, saveName } from "../lib/session";
import { LEVEL_MS, decode, usePlayback, type Voice } from "../lib/sound";
import { runHere, type LocalRun } from "../lib/sql";
import { Booth } from "./Booth";
import { CAST } from "../lib/cast";
import { Puppet } from "./Puppet";
import { Polygraph } from "./Polygraph";
import { Bars } from "./Reveal";
import { Choice } from "./Choice";
import { Help } from "./Help";

export const LIMIT_MS = 10_000;
const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

function deal(topic: TopicId): StandClaim {
  const { suggestions } = TOPICS[topic];
  const a = pick(suggestions);
  return { topic, a, b: pick(suggestions.filter((s) => s !== a)) };
}

export function Stand({ roomCode }: { roomCode?: string }) {
  const [claim, setClaim] = useState<StandClaim>({ topic: "dogs", a: "Kevin", b: "Fido" });
  const [character, setCharacter] = useState<CharacterId>("doug");
  const [name, setName] = useState(getName);
  const [ready, setReady] = useState(false);
  const run = useCheck(claim);
  const counts = run?.results[0].numbers.map(([, n]) => n);
  const unknown = counts?.[0] === 0 ? claim.a : counts?.[1] === 0 ? claim.b : null;
  const equal = counts !== undefined && !unknown && counts[0] === counts[1];
  const usable = counts !== undefined && !unknown && !equal;
  const isTrue = run?.results[0].isTrue ?? false;

  if (ready) return <Testimony {...{ claim, character, name, roomCode }} back={() => setReady(false)} />;

  const topic = TOPICS[claim.topic];
  return (
    <main className="stand">
      <StandHeader roomCode={roomCode} />
      <form
        className="sheet"
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          saveName(name);
          setReady(true);
          window.scrollTo(0, 0);
        }}
      >
        <div>
          <p className="step">Step 1 of 3</p>
          <h1>Make a claim</h1>
          <p className="lead">Change the names until you like it. It can be true or a lie.</p>
        </div>
        <div className="tabs" role="group" aria-label="What it's about">
          {Object.values(TOPICS).map(({ id, label }) => (
            <button type="button" key={id} aria-pressed={claim.topic === id} onClick={() => setClaim(deal(id))}>{label}</button>
          ))}
        </div>
        <datalist id="known">{topic.suggestions.map((s) => <option key={s} value={s} />)}</datalist>
        <p className="says">{sentenceFor({ ...claim, a: claim.a || "…", b: claim.b || "…" })}</p>
        <div className="pair">
          <label>More<input list="known" value={claim.a} maxLength={30} onChange={(e) => setClaim({ ...claim, a: e.target.value })} required /></label>
          <button type="button" className="swap" aria-label="Swap" title="Swap" onClick={() => setClaim({ ...claim, a: claim.b, b: claim.a })}>
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M4 8h15m-4-4 4 4-4 4M20 16H5m4-4-4 4 4 4" /></svg>
          </button>
          <label>than<input list="known" value={claim.b} maxLength={30} onChange={(e) => setClaim({ ...claim, b: e.target.value })} required /></label>
        </div>
        {claim.topic === "dogs" && <p className="small">Try your own name. Every name given to at least five licensed dogs is in here.</p>}

        <section className={`secret claim ${usable ? (isTrue ? "true" : "false") : ""}`} aria-live="polite">
          <p className="secret-head"><b>Only you can see this</b></p>
          {unknown && <p>{claim.topic === "dogs" ? `Fewer than five dogs in New York are called ${unknown}. Try another name.` : `The city has no record of “${unknown}”. Pick one from the list.`}</p>}
          {equal && <p>Exactly the same number of each. Change one of them.</p>}
          {!counts && <p>Checking the records…</p>}
          {usable && (
            <>
              <p className="verdict-line">{isTrue ? "That’s true. Make them doubt it." : "That’s a lie. Keep a straight face."}</p>
              <Bars run={run} position={0} />
            </>
          )}
        </section>

        <fieldset className="cast">
          <legend>Who should say it? {CAST[character].name}</legend>
          {(Object.keys(CAST) as CharacterId[]).map((id) => (
            <label key={id} className={id === character ? "chosen" : ""}>
              <input type="radio" name="character" checked={id === character} onChange={() => setCharacter(id)} />
              <Puppet id={id} />
              <span className="visually-hidden">{CAST[id].name}</span>
            </label>
          ))}
        </fieldset>
        <div className="sign">
          <label>Your name<input value={name} maxLength={16} autoComplete="nickname" onChange={(e) => setName(e.target.value)} required /></label>
          <button className="button primary" disabled={!usable}>Next: say it</button>
        </div>
      </form>
    </main>
  );
}

function StandHeader({ roomCode }: { roomCode?: string }) {
  return (
    <header className="topbar">
      <button className="wordmark" onClick={goHome} aria-label="Straight Face, go to the start">Straight Face</button>
      {roomCode && <button className="sound-toggle" onClick={() => goToRoom(roomCode)}>Back to room {roomCode}</button>}
      <Help />
    </header>
  );
}

/** Runs the claim's query here, so nothing leaves the device while the player is choosing. */
function useCheck(claim: StandClaim): LocalRun | null {
  const [done, setDone] = useState<{ sql: string; run: LocalRun } | null>(null);
  const trimmed = { ...claim, a: claim.a.trim(), b: claim.b.trim() };
  const sql = trimmed.a && trimmed.b ? sqlFor(trimmed) : "";
  const { table } = TOPICS[claim.topic];
  useEffect(() => {
    if (!sql) return;
    let live = true;
    const timer = setTimeout(() => {
      runHere(table, [sql]).then(
        (run) => live && setDone({ sql, run }),
        () => {},
      );
    }, 150);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [sql, table]);
  return done?.sql === sql ? done.run : null;
}

type TestimonyProps = { claim: StandClaim; character: CharacterId; name: string; roomCode?: string; back: () => void };

function Testimony({ claim, character, name, roomCode, back }: TestimonyProps) {
  const testify = useAction(api.stand.testify);
  const [state, setState] = useState<"waiting" | "asking" | "recording" | "recorded" | "sending">("waiting");
  const [levels, setLevels] = useState<number[]>([]);
  const [take, setTake] = useState<{ wav: ArrayBuffer; voice: Voice } | null>(null);
  const [problem, setProblem] = useState("");
  const recorder = useRef<Recorder | null>(null);
  const playback = usePlayback(take?.voice ?? null);
  const who = CAST[character].name;
  const filming = useQuery(api.stand.front, { reserved: isJudge() })?.filming ?? false;

  async function finish() {
    const current = recorder.current;
    if (!current) return;
    recorder.current = null;
    const wav = current.stop();
    if (wav.byteLength < 16_000 * 2) {
      setProblem("That was very short. Say the whole claim.");
      setState("waiting");
      return;
    }
    setTake({ wav, voice: await decode(wav) });
    setState("recorded");
  }
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    if (state !== "recording") return;
    const timer = setTimeout(() => void finishRef.current(), LIMIT_MS - 300);
    return () => clearTimeout(timer);
  }, [state]);
  useEffect(() => () => recorder.current?.cancel(), []);

  async function start() {
    setProblem("");
    setLevels([]);
    setTake(null);
    setState("asking");
    try {
      // Quiet voices still move the needle.
      recorder.current = await record((level) => setLevels((all) => [...all, Math.min(1, level * 7)]));
      setState("recording");
    } catch {
      setProblem(`Your browser didn't let us use the microphone. Allow it and try again. If you opened this inside another app, open it in Safari or Chrome. Or let ${who} read it out.`);
      setState("waiting");
    }
  }

  async function send(wav?: ArrayBuffer) {
    playback.stop();
    setState("sending");
    setProblem("");
    try {
      goToStatement(await testify({ token: getToken(), name, character, claim, audio: wav, roomCode, reserved: isJudge() }));
    } catch (e) {
      setProblem(messageFrom(e));
      setState(wav ? "recorded" : "waiting");
    }
  }

  const recording = state === "recording";
  const at = playback.ms;
  const level = recording ? (levels.at(-1) ?? 0) : at !== null && take ? (take.voice.levels[Math.floor(at / LEVEL_MS)] ?? 0) : 0;
  return (
    <main className="stand">
      <StandHeader roomCode={roomCode} />
      <section className="stage recording">
        <Booth character={character} mood={recording || at !== null ? "talking" : "idle"} open={level} label={who} />
        <div className="testimony">
          <p className="step">Step 2 of 3</p>
          <p className="cue"><span>{state === "recorded" || state === "sending" ? "Happy with it?" : "Say this out loud, in your own words:"}</span> {sentenceFor(claim)}</p>
          {filming && state === "waiting" && <p className="small">{who} acts it out on film. Say “um” or stop to think, and it shows on that face.</p>}
          <Polygraph levels={take ? take.voice.levels : levels} totalMs={take ? take.voice.sound.duration * 1000 : LIMIT_MS} ms={take ? (at ?? Infinity) : Infinity} />
          <div className="actions">
            {(state === "waiting" || state === "asking") && <button className="button primary big speak" disabled={state === "asking"} onClick={() => void start()}><Choice name="Start talking" what="Up to ten seconds" mic /></button>}
            {recording && <button className="button stop big" onClick={() => void finish()}>I’m done</button>}
            {(state === "recorded" || state === "sending") && take && (
              <>
                <button className="button primary big" disabled={state === "sending"} onClick={() => void send(take.wav)}>{state === "sending" ? "Sending…" : "Use this recording"}</button>
                <button className="button" disabled={state === "sending"} onClick={playback.start}>Play it back</button>
                <button className="button quiet" disabled={state === "sending"} onClick={() => void start()}>Record again</button>
              </>
            )}
          </div>
          <p className="error" role="alert">{problem}</p>
          {state === "waiting" && (
            <p className="small">
              No microphone? <button className="link" onClick={() => void send()}>Let {who} read it out</button> or <button className="link" onClick={back}>change the claim</button>.
            </p>
          )}
          <p className="small">Your recording goes to AssemblyAI to be written down{filming && `, then to Hedra, which films ${who} saying it in your voice`}. Anyone with your link can hear it. Our {filming ? "copies are" : "copy is"} deleted after three days, or whenever you say so.</p>
        </div>
      </section>
    </main>
  );
}
