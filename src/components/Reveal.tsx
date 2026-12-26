import { useEffect, useState } from "react";
import type { View } from "../App";
import { spokenMs } from "../../shared/timeline";
import { runHere, type LocalRun } from "../lib/sql";

const FIRST_MS = 700;
const PAUSE_MS = 450;

/**
 * Runs the queries on this device, then gives the two liars and finally the honest one
 * their moment: a stamp, the numbers, and one last thing to say for themselves.
 */
export function useReveal(answer: View["answer"]) {
  const [run, setRun] = useState<LocalRun | null>(null);
  const [failed, setFailed] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const ready = run !== null || failed;
  const key = answer === null ? null : answer.claims.map((c) => c.sql).join();

  useEffect(() => {
    if (!answer) return;
    let live = true;
    runHere(answer.table, answer.claims.map((c) => c.sql)).then(
      (result) => live && setRun(result),
      () => live && setFailed(true),
    );
    return () => void (live = false);
    // The same answer arrives as a new object whenever the room changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  const order = answer ? [0, 1, 2].sort((a, b) => Number(answer.claims[a].isTrue) - Number(answer.claims[b].isTrue)) : [];
  let end = FIRST_MS;
  const beats = order.map((position) => {
    const beat = { position, startMs: end, endMs: end + spokenMs(answer!.claims[position].quip, answer!.claims[position].clip) };
    end = beat.endMs + PAUSE_MS;
    return beat;
  });
  const done = answer !== null && elapsed >= end;

  useEffect(() => {
    if (!ready || done) return;
    const started = performance.now() - elapsed;
    const timer = setInterval(() => setElapsed(performance.now() - started), 50);
    return () => clearInterval(timer);
    // `elapsed` is only read when the clock starts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, done]);

  const current = done ? undefined : beats.find((b) => elapsed >= b.startMs && elapsed < b.endMs + PAUSE_MS);
  const verdicts = [0, 1, 2].map((i) => {
    const beat = beats.find((b) => b.position === i);
    return beat && elapsed >= beat.startMs ? answer!.claims[i].isTrue : null;
  });
  return {
    run,
    order,
    failed,
    verdicts,
    done,
    speaker: current?.position ?? null,
    progress: current ? Math.min(1, (elapsed - current.startMs) / (current.endMs - current.startMs)) : 0,
    skip: () => setElapsed(Number.MAX_SAFE_INTEGER),
  };
}

const label = (name: string) => name.replaceAll("_", " ");

export function Bars({ run, position }: { run: LocalRun | null; position: number }) {
  const numbers = run?.results[position].numbers ?? [];
  const biggest = Math.max(1, ...numbers.map(([, n]) => n));
  if (numbers.length === 0) return null;
  return (
    <dl className="bars">
      {numbers.map(([name, n]) => (
        <div key={name}>
          <dt>{label(name)}</dt>
          <dd>
            <span className="track"><i style={{ width: `${(n / biggest) * 100}%` }} /></span>
            <b>{n.toLocaleString()}</b>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function Evidence({ view, position, run }: { view: View; position: number; run: LocalRun | null }) {
  const claim = view.answer!.claims[position];
  const everyone = view.answer!.claims.reduce((sum, c) => sum + c.picks, 0);
  const voters = view.mode === "party" ? view.players.filter((p) => claim.votedBy.includes(p.id)) : [];
  return (
    <div className="evidence">
      <Bars run={run} position={position} />
      <details>
        <summary>See the query</summary>
        <pre tabIndex={0}><code>{claim.sql}</code></pre>
      </details>
      {voters.length > 0 && (
        <ul className="roster" aria-label="Picked by">
          {voters.map((p) => <li key={p.id} className="chip" data-colour={p.colour % 6}>{p.name}</li>)}
        </ul>
      )}
      {everyone >= 10 && <p className="small">{Math.round((claim.picks / everyone) * 100)}% of everyone so far picked this</p>}
    </div>
  );
}
