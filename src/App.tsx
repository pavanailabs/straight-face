import { useQuery } from "convex/react";
import type { FunctionReturnType } from "convex/server";
import { useEffect, useState } from "react";
import { api } from "../convex/_generated/api";
import { Final } from "./components/Final";
import { Home } from "./components/Home";
import { Join, Lobby } from "./components/Lobby";
import { RoundScreen } from "./components/RoundScreen";
import { useClockOffset } from "./lib/clock";
import { Stand } from "./components/Stand";
import { Statement } from "./components/Statement";
import { getToken, goHome, useRoute } from "./lib/session";
import { warmUp } from "./lib/sql";

export type View = NonNullable<FunctionReturnType<typeof api.game.view>>;
export type RoomProps = { view: View; token: string };

export function App() {
  const route = useRoute();
  if (route.page === "room") return <Room key={route.code} code={route.code} />;
  if (route.page === "stand") return <Stand roomCode={route.roomCode} />;
  if (route.page === "statement") return <Statement key={route.slug} slug={route.slug} />;
  return <Home />;
}

function Room({ code }: { code: string }) {
  const [token] = useState(getToken);
  const view = useQuery(api.game.view, { code, token });
  const offset = useClockOffset();
  useEffect(warmUp, []);

  if (view === undefined || offset === null) return <Notice title="Rounding up the suspects…" />;
  if (view === null) return <Notice title="That room has closed." text="Rooms are cleared after a day." action />;
  if (!view.joined) {
    if (view.mode === "solo") return <Notice title="That's somebody's solo game." text="Start your own, it takes one tap." action />;
    return <Join view={view} token={token} />;
  }
  if (view.status === "lobby") return <Lobby view={view} token={token} />;
  if (view.status === "final") return <Final view={view} token={token} />;
  return <RoundScreen key={view.round!.startedAt} view={view} token={token} offset={offset} />;
}

function Notice({ title, text, action }: { title: string; text?: string; action?: boolean }) {
  return (
    <main className="notice" aria-live="polite">
      <h1>{title}</h1>
      {text && <p>{text}</p>}
      {action && <button className="button primary" onClick={goHome}>Go to the start</button>}
    </main>
  );
}
