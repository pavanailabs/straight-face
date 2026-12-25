import { useEffect, useState } from "react";
import type { View } from "../App";
import { runHere, type LocalRun } from "../lib/sql";

const FIRST_MS = 700;
const EACH_MS = 1100;
const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Runs the queries on this device, then shows the two liars and finally the honest one. */
export function useReveal(answer: View["answer"]) {
  const [run, setRun] = useState<LocalRun | null>(null);
  const [failed, setFailed] = useState(false);
  const [shown, setShown] = useState(0);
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

  useEffect(() => {
    if (!ready || shown >= 3) return;
    const timer = setTimeout(() => setShown((n) => n + 1), reducedMotion() ? 0 : shown === 0 ? FIRST_MS : EACH_MS);
    return () => clearTimeout(timer);
  }, [ready, shown]);

  const order = answer ? [0, 1, 2].sort((a, b) => Number(answer.claims[a].isTrue) - Number(answer.claims[b].isTrue)) : [];
  const verdicts = [0, 1, 2].map((i) => (answer && order.indexOf(i) < shown && order.includes(i) ? answer.claims[i].isTrue : null));
  return { run, failed, verdicts, done: shown >= 3 };
}

const label = (name: string) => name.replaceAll("_", " ");

export function Evidence({ view, position, run }: { view: View; position: number; run: LocalRun | null }) {
  const claim = view.answer!.claims[position];
  const numbers = run?.results[position].numbers ?? [];
  const biggest = Math.max(1, ...numbers.map(([, n]) => n));
  const everyone = view.answer!.claims.reduce((sum, c) => sum + c.picks, 0);
  const voters = view.mode === "party" ? view.players.filter((p) => claim.votedBy.includes(p.id)) : [];
  return (
    <div className="evidence">
      {numbers.length > 0 && (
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
      )}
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
