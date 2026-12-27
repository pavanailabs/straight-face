import { useMutation, useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "../../convex/_generated/api";
import { TOPICS, sentenceFor, sqlFor } from "../../shared/claims";
import { juryOn, type Opinion } from "../../shared/jury";
import { LYING_FROM, readTells, type Reading } from "../../shared/tells";
import { getName, getToken, goHome, goToRoom, goToStand, linkTo, messageFrom, saveName, share } from "../lib/session";
import { usePreload } from "../lib/clips";
import { LEVEL_MS, decode, knock, usePlayback, type Voice } from "../lib/sound";
import { runHere, type LocalRun } from "../lib/sql";
import { Booth } from "./Booth";
import { CAST } from "../lib/cast";
import { Puppet, puppetPicture } from "./Puppet";
import { InMakeUp, SelfPlaying, TimeLeft } from "./Film";
import { Polygraph } from "./Polygraph";
import { Bars } from "./Reveal";
import { Help } from "./Help";

type View = NonNullable<FunctionReturnType<typeof api.stand.view>>;
type Answer = NonNullable<View["answer"]>;

export function Statement({ slug }: { slug: string }) {
  const [token] = useState(getToken);
  const view = useQuery(api.stand.view, { slug, token });
  if (view === undefined) return <Notice title="Finding the witness…" />;
  if (view === null) return <Notice title="This statement has been deleted." text="They only last three days." again />;
  if (view.status === "failed") return <Notice title="Let’s try that again." text={view.problem ?? ""} again />;
  if (view.status === "listening") return <Notice title={view.isMine ? "The stenographer is typing…" : `${view.name} is still talking…`} text="Every pause is being written down." />;
  return <Ready view={view} slug={slug} token={token} />;
}

const SUSPENSE_MS = 1900;

/** Holds the verdict back for a moment after a vote, then bangs the gavel. */
function useSuspense(known: boolean) {
  const [wasKnown] = useState(known);
  const [exposed, setExposed] = useState(known);
  useEffect(() => {
    if (!known || wasKnown) return;
    const timer = setTimeout(() => {
      setExposed(true);
      knock();
    }, SUSPENSE_MS);
    return () => clearTimeout(timer);
  }, [known, wasKnown]);
  return exposed;
}

function Notice({ title, text, again }: { title: string; text?: string; again?: boolean }) {
  return (
    <main className="notice" aria-live="polite">
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      {again && <button className="button primary" onClick={() => goToStand()}>Take the stand</button>}
    </main>
  );
}

function useVoice(url: string | null) {
  const [voice, setVoice] = useState<Voice | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!url) return;
    let live = true;
    fetch(url)
      .then(async (r) => decode(await r.arrayBuffer()))
      .then(
        (v) => live && setVoice(v),
        () => live && setFailed(true),
      );
    return () => void (live = false);
  }, [url]);
  return { voice, failed };
}

/** Downloads the whole film first. Left to itself, an iPhone doesn't load a video until it plays. */
function useFilm(url: string | null) {
  const [film, setFilm] = useState<{ from: string; src: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!url) return;
    let src = "";
    let live = true;
    fetch(url)
      .then(async (r) => {
        if (!r.ok) throw new Error(`${r.status}`);
        const film = await r.blob();
        if (live) setFilm({ from: url, src: (src = URL.createObjectURL(film)) });
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
      if (src) URL.revokeObjectURL(src);
    };
  }, [url]);
  return { src: film && film.from === url ? film.src : null, failed };
}

function Ready({ view, slug, token }: { view: View; slug: string; token: string }) {
  const { claim, character, name, words, answer, isMine } = view;
  const judge = useMutation(api.stand.judge);
  const { voice, failed } = useVoice(view.audioUrl);
  const { ms, played, start, stop } = usePlayback(voice);
  const [voter, setVoter] = useState(getName);
  const [error, setError] = useState("");
  const reading = useMemo(() => readTells(words, [claim.a, claim.b]), [words, claim.a, claim.b]);
  const film = useRef<HTMLVideoElement>(null);
  const [skipped, setSkipped] = useState(false);
  const [unplayable, setUnplayable] = useState(false);
  const download = useFilm(view.film?.url ?? null);
  const filmUrl = skipped || unplayable || download.failed ? null : (view.film?.url ?? null);
  const filmReady = download.src !== null;
  const playing = ms !== null;
  const heard = playing ? ms : played || answer ? Infinity : 0;

  useEffect(() => {
    const element = film.current;
    if (!element || !playing) return;
    element.currentTime = 0;
    element.play().catch(() => {});
    return () => element.pause();
  }, [playing]);

  async function vote(believes: boolean) {
    setError("");
    stop();
    try {
      saveName(voter);
      await judge({ slug, token, name: voter, believes });
      window.scrollTo(0, 0);
    } catch (e) {
      setError(messageFrom(e));
    }
  }

  const level = playing && voice ? (voice.levels[Math.floor(ms / LEVEL_MS)] ?? 0) : 0;
  usePreload([answer?.reaction.clip ?? undefined]);
  const exposed = useSuspense(answer !== null);
  const revealed = exposed && answer !== null && !playing;
  const right = answer !== null && view.myVerdict === answer.isTrue;
  if (view.film?.status === "filming" && !skipped && !isMine && !answer) {
    return <InMakeUp character={character} name={name} readyAt={view.film.readyAt} skip={() => setSkipped(true)} />;
  }

  // On film, the face is the evidence, so what the detector marked stays hidden until the vote.
  const showMarks = !filmUrl || answer !== null;
  const reaction = revealed && !isMine ? answer.reaction : null;
  let headline = `${name} takes the stand`;
  if (isMine) headline = answer!.isTrue ? "You told the truth" : "You lied to the court";
  else if (answer && !exposed) headline = "Checking the records…";
  else if (answer) headline = right ? `You saw through ${name}` : `${name} fooled you`;

  return (
    <main className="stand">
      <header className="topbar">
        <button className="wordmark" onClick={goHome} aria-label="Straight Face, go to the start">Straight Face</button>
        {view.roomCode && <button className="sound-toggle" onClick={() => goToRoom(view.roomCode!)}>Back to room {view.roomCode}</button>}
        <Help />
      </header>
      <section className="stage">
        <Booth
          character={character}
          mood={playing ? "talking" : revealed ? (answer.isTrue ? "honest" : "caught") : "idle"}
          open={level}
          verdict={revealed && !(isMine && filmUrl) ? answer.isTrue : undefined}
          label={view.typed ? CAST[character].name : name}
          film={
            reaction?.clip?.film ? (
              <SelfPlaying clip={reaction.clip} fallback={<Puppet id={character} mood={answer!.isTrue ? "honest" : "caught"} />} />
            ) : filmUrl ? (
              <video ref={film} src={download.src ?? undefined} onError={() => setUnplayable(true)} poster={puppetPicture(character)} muted playsInline preload="auto" />
            ) : undefined
          }
        />
        <div className="testimony">
          <h1>{headline}</h1>
          <p className="caption transcript">
            {words.map((word, i) => {
              const tell = reading.tells.find((t) => "word" in t && t.word === i);
              const said = heard >= word.start;
              return <span key={i} className={`${said ? "said" : "unsaid"} ${said && tell && showMarks ? "told" : ""}`}>{word.text} </span>;
            })}
          </p>
          {reaction && <p className="comeback">“{reaction.line}”</p>}
          {voice && showMarks && <Polygraph levels={voice.levels} totalMs={voice.sound.duration * 1000} ms={heard} words={words} tells={reading.tells} />}
          <div className="actions">
            <button className={played || answer ? "button" : "button primary big"} disabled={!voice || playing || (filmUrl !== null && !filmReady && !answer)} onClick={start}>
              {failed ? "Couldn’t load the voice" : !voice ? "Loading the voice…" : filmUrl && !filmReady && !answer ? "Loading the film…" : played || answer ? "Play it again" : filmUrl ? "Watch the testimony" : "Hear the testimony"}
            </button>
          </div>
          {filmUrl && !answer && <p className="small">{CAST[character].name} acts out how {name} sounded, but was never told if it’s true.</p>}
        </div>
      </section>

      <section className="panel court">
        {!answer && (
          <form className="ballot" onSubmit={(e) => e.preventDefault()}>
            <h2>{view.typed ? CAST[character].name : name} claims: {sentenceFor(claim)}</h2>
            <label>Your name<input value={voter} maxLength={16} autoComplete="nickname" onChange={(e) => setVoter(e.target.value)} /></label>
            <div className="choices">
              <button type="button" className="choice believe" onClick={() => void vote(true)}>That’s true</button>
              <button type="button" className="choice doubt" onClick={() => void vote(false)}>That’s a lie</button>
            </div>
            <p className="error" role="alert">{error}</p>
            {view.juryCount > 0 && <p className="small">{view.juryCount} {view.juryCount === 1 ? "person has" : "people have"} voted.</p>}
          </form>
        )}
        {answer && <Evidence {...{ view, answer, reading, slug, token, exposed }} />}
      </section>
    </main>
  );
}

function Evidence({ view, answer, reading, slug, token, exposed }: { view: View; answer: Answer; reading: Reading; slug: string; token: string; exposed: boolean }) {
  const { claim, isMine, typed, words } = view;
  const jury = useMemo(() => (typed ? [] : juryOn(view.character, reading, words)), [typed, view.character, reading, words]);
  const [run, setRun] = useState<LocalRun | null>(null);
  const { topic, a, b } = claim;
  useEffect(() => {
    let live = true;
    runHere(TOPICS[topic].table, [sqlFor({ topic, a, b })]).then((r) => live && setRun(r), () => {});
    return () => void (live = false);
  }, [topic, a, b]);
  const fooled = (believes: boolean) => believes !== answer.isTrue;
  const detectorSaysLie = reading.wobble >= LYING_FROM;

  return (
    <>
      {isMine && <Invite view={view} slug={slug} token={token} />}
      <div className={`claim ${answer.isTrue ? "true" : "false"}`}>
        <p className="claim-body claim-text">{sentenceFor(claim)}</p>
        <div className="evidence">
          <Bars run={run} position={0} />
          {!run && <p>Checking the records…</p>}
          <details>
            <summary>See the query</summary>
            <pre tabIndex={0}><code>{sqlFor(claim)}</code></pre>
          </details>
        </div>
      </div>
      {exposed && (
        <>
          {(answer.verdicts.length > 0 || isMine) && (
            <section>
              <h2>{isMine ? "Your friends" : "The jury"}</h2>
              {answer.verdicts.length === 0 && <p className="small">Nobody has voted yet. Votes appear here the moment they’re cast.</p>}
              <ul className="votes" aria-live="polite">
                {answer.verdicts.map((x, i) => (
                  <li key={i} className={fooled(x.believes) ? "fooled" : ""}>
                    <b>{x.isMe ? "You" : x.name}</b> {x.believes ? "believed it" : "called it a lie"}
                    <span>{fooled(x.believes) ? "Fooled" : "Got it right"}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {jury.length > 0 && (
            <section>
              <h2>The animals</h2>
              <ul className="jury">{jury.map((opinion) => <Juror key={opinion.character} opinion={opinion} fooled={fooled(opinion.believes)} />)}</ul>
            </section>
          )}
          {!typed && (
            <section className="detector">
              <h2>The joke lie detector says {detectorSaysLie ? "lie" : "truth"}</h2>
              <p className="gauge" role="meter" aria-valuenow={reading.wobble} aria-valuemin={0} aria-valuemax={100} aria-label="Wobble"><i style={{ width: `${reading.wobble}%` }} /></p>
              <p>
                Wobble: {reading.wobble} out of 100, and {detectorSaysLie !== answer.isTrue ? "it was right" : "it was wrong"}.{" "}
                It’s a joke: the pauses, “um”s and restarts are really measured, but they don’t prove anything.
            {answer.record && answer.record.detector >= 10 && answer.record.people >= 10 &&
              ` So far it’s right ${Math.round((answer.record.detectorRight / answer.record.detector) * 100)}% of the time. People manage ${Math.round((answer.record.peopleRight / answer.record.people) * 100)}%.`}
          </p>
            </section>
          )}
          {!isMine && <button className="button primary big" onClick={() => goToStand(view.roomCode ?? undefined)}>Your turn on the stand</button>}
          {run && (
            <p className="source">
              Your device checked {run.rows.toLocaleString()} rows. Data: <a href={run.data.source.url} target="_blank" rel="noreferrer">{run.data.source.name}</a>, NYC Open Data. {run.data.note}
            </p>
          )}
        </>
      )}
    </>
  );
}

function Juror({ opinion: { character, believes, line }, fooled }: { opinion: Opinion; fooled: boolean }) {
  return (
    <li>
      <Puppet id={character} />
      <p><b>{CAST[character].name} {believes ? "believes it" : "doesn’t buy it"}{fooled ? ". Fooled." : "."}</b> {line}</p>
    </li>
  );
}

function Invite({ view, slug, token }: { view: View; slug: string; token: string }) {
  const remove = useMutation(api.stand.remove);
  const [note, setNote] = useState("");
  const [sure, setSure] = useState(false);
  const who = CAST[view.character].name;
  const attempt = (work: Promise<unknown>) => work.catch((e) => setNote(messageFrom(e)));
  return (
    <section className="invite">
      <p className="step">Step 3 of 3</p>
      <h2>Send it to a friend and see if they believe you</h2>
      <div className="actions">
        <button className="button primary" onClick={() => void share("Am I lying? Listen and decide.", linkTo(`s/${slug}`)).then(setNote)}>Send your link</button>
        {view.film?.url && <a className="button" href={view.film.url} target="_blank" rel="noreferrer">Open your film</a>}
        <button className="button quiet" onClick={() => goToStand(view.roomCode ?? undefined)}>Another claim</button>
      </div>
      {view.film?.status === "filming" && <p role="status">{who} is being filmed saying it in your voice. <TimeLeft readyAt={view.film.readyAt} /> You can send the link now.</p>}
      {view.film?.status === "failed" && <p className="small" role="status">The film didn’t work this time, so your friends will see a photo of {who}. It still has your voice.</p>}
      <p role="status" className="small">{note}</p>
      <p className="small">
        {sure ? (
          <>Delete it for everyone? <button className="link" onClick={() => void attempt(remove({ slug, token }))}>Yes, delete my recording</button></>
        ) : (
          <button className="link" onClick={() => setSure(true)}>Delete my recording</button>
        )}
      </p>
    </section>
  );
}
