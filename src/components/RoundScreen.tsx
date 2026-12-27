import { useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";
import { VOTE_WINDOW_MS, spokenMs, timeline } from "../../shared/timeline";
import type { RoomProps } from "../App";
import { useServerNow } from "../lib/clock";
import { goHome, messageFrom } from "../lib/session";
import { CAST } from "../lib/cast";
import { usePreload } from "../lib/clips";
import { toggleSound } from "../lib/sound";
import { Interview, SoundButton } from "./Interview";
import { Lineup } from "./Lineup";
import { Bars, Evidence, useReveal } from "./Reveal";
import { Help } from "./Help";

const longDate = (iso: string) =>
  new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });

export function RoundScreen({ view, token, offset }: RoomProps & { offset: number }) {
  const vote = useMutation(api.game.vote);
  const next = useMutation(api.game.next);
  const [skipped, setSkipped] = useState(false);
  const [picked, setPicked] = useState<number | null>(null);
  const [error, setError] = useState("");

  const round = view.round!;
  const party = view.mode === "party";
  const now = useServerNow(offset, view.status === "round");
  const { beats, totalMs } = timeline(round.claims.map((c) => spokenMs(c.line, c.clip)));
  const at = now - round.startedAt;
  const revealed = view.answer !== null;
  const talking = !skipped && !revealed && at < totalMs;
  // Each suspect stays on screen until the next one begins.
  const speaker = Math.max(0, beats.findLastIndex((b) => at >= b.startMs - 300));
  const progress = Math.min(1, Math.max(0, (at - beats[speaker].startMs) / (beats[speaker].endMs - beats[speaker].startMs)));

  const mine = round.myPosition ?? picked;
  const reveal = useReveal(view.answer);
  // The suspects are the show, so bring them back into view for each new part of it.
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [revealed]);
  // The excuses only reach this device after the vote, so they load while the queries run.
  const excuses = reveal.order.map((i) => view.answer!.claims[i].clip);
  usePreload([...round.claims.map((c) => c.clip), ...excuses, ...view.upNext]);
  const hasClips = round.claims.some((c) => c.clip);
  const waiting = view.players.filter((p) => !p.hasVoted);
  const left = round.voteDeadline === null ? null : Math.max(0, round.voteDeadline - now);

  async function choose(position: number) {
    if (mine !== null || talking || revealed) return;
    setPicked(position);
    setError("");
    try {
      await vote({ code: view.code, token, roundIndex: view.roundIndex, position });
    } catch (e) {
      setPicked(null);
      setError(messageFrom(e));
    }
  }

  const excuse = revealed && !reveal.done ? reveal.speaker : null;
  const me = view.players.find((p) => p.isMe)!;
  const gotIt = view.answer !== null && mine !== null && view.answer.claims[mine].isTrue;
  let headline = "Two are lying. Who isn’t?";
  if (revealed && !reveal.done) headline = "Checking the records…";
  else if (revealed) headline = mine === null ? "Too slow. They got away" : gotIt ? "You saw right through them" : CAST[round.claims[mine].character].fooled;
  else if (mine !== null) headline = "Locked in";

  return (
    <main className="round">
      <header className="topbar">
        <button className="wordmark" onClick={goHome} aria-label="Straight Face, leave the game">Straight Face</button>
        <span>Round {view.roundIndex + 1} of {view.roundCount}</span>
        {hasClips && <button className="sound-toggle" onClick={toggleSound}><SoundButton /></button>}
        <span className="score">{party ? `${me.score} points` : `${me.right} right`}</span>
        <Help />
      </header>
      <p className="topic">{round.topic}</p>
      {talking ? (
        <Interview
          key={speaker}
          character={round.claims[speaker].character}
          number={speaker + 1}
          line={round.claims[speaker].line}
          clip={round.claims[speaker].clip}
          progress={progress}
        />
      ) : excuse !== null ? (
        <Interview
          key={excuse}
          character={round.claims[excuse].character}
          number={excuse + 1}
          line={view.answer!.claims[excuse].quip}
          clip={view.answer!.claims[excuse].clip}
          progress={reveal.progress}
          verdict={view.answer!.claims[excuse].isTrue}
          mine={mine === excuse}
        >
          <div className={`claim ${view.answer!.claims[excuse].isTrue ? "true" : "false"}`}>
            <p className="claim-body claim-text">{round.claims[excuse].claim}</p>
            <Bars run={reveal.run} position={excuse} />
          </div>
        </Interview>
      ) : (
        <Lineup cast={round.claims} speaker={null} progress={0} verdicts={reveal.verdicts} myPosition={mine} headline={headline} />
      )}

      <section className="panel">
        <div className="panel-head">
          {revealed && <span>{reveal.done && !view.isHost ? "Waiting for the host to move on" : "The records are in"}</span>}
          {reveal.done && view.isHost && (
            <button
              className="button primary"
              onClick={() => next({ code: view.code, token, roundIndex: view.roundIndex }).catch((e) => setError(messageFrom(e)))}
            >
              {view.roundIndex + 1 === view.roundCount ? "See how you did" : "Next round"}
            </button>
          )}
          {revealed && !reveal.done && <button className="button quiet" onClick={reveal.skip}>Skip the excuses</button>}
          {talking && <span>{speaker + 1} of 3. Listen, then vote</span>}
          {talking && <button className="button quiet" onClick={() => setSkipped(true)}>Skip to the vote</button>}
          {!talking && !revealed && <span>Tap the honest one</span>}
          {!talking && !revealed && left !== null && (
            <span className="timer" role="timer" aria-label={`${Math.ceil(left / 1000)} seconds left`}>
              <i style={{ width: `${Math.min(100, (left / VOTE_WINDOW_MS) * 100)}%` }} />
            </span>
          )}
        </div>
        {!talking && excuse === null && <ol className="claims">
          {round.claims.map((claim, i) => {
            const verdict = reveal.verdicts[i];
            const state = [
              "claim",
              mine === i ? "mine" : "",
              verdict === null ? "" : verdict ? "true" : "false",
            ].join(" ");
            const body = (
              <>
                <b className="claim-number" aria-hidden="true">{i + 1}</b>
                <span className="claim-text">
                  <span className="claim-who">{CAST[claim.character].name}, {mine === i ? "your pick" : CAST[claim.character].billing}</span>
                  {claim.claim}
                </span>
              </>
            );
            return (
              <li key={claim.character} className={state}>
                {revealed ? (
                  <div className="claim-body">{body}</div>
                ) : (
                  <button className="claim-body" disabled={mine !== null} onClick={() => void choose(i)}>{body}</button>
                )}
                {verdict !== null && <Evidence view={view} position={i} run={reveal.run} />}
              </li>
            );
          })}
        </ol>}
        <p className="error" role="alert">{error}</p>
        {party && !revealed && !talking && mine !== null && waiting.length > 0 && (
          <p className="small" role="status">Waiting for {waiting.map((p) => p.name).join(", ")}</p>
        )}
        {reveal.done && (
          <footer className="after">
            {party && (
              <ul className="roster" aria-label="Scores">
                {[...view.players].sort((a, b) => b.score - a.score).map((p) => (
                  <li key={p.id} className="chip" data-colour={p.colour % 6}>
                    {p.name} <b>{p.score}</b>{p.points ? <em>+{p.points}</em> : null}
                  </li>
                ))}
              </ul>
            )}
            {reveal.run && (
              <p className="source">
                Your device just ran these three queries on {reveal.run.rows.toLocaleString()} rows
                in {reveal.run.ms < 1 ? "under 1" : Math.round(reveal.run.ms)} ms. Data:{" "}
                <a href={reveal.run.data.source.url} target="_blank" rel="noreferrer">{reveal.run.data.source.name}</a>,
                NYC Open Data, saved {longDate(reveal.run.data.savedOn)}. {reveal.run.data.note}
              </p>
            )}
            {reveal.failed && <p className="source">Your device couldn’t load the data, so these are the checked answers from the game.</p>}
          </footer>
        )}
      </section>
    </main>
  );
}
