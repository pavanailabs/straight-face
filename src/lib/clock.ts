import { useMutation } from "convex/react";
import { useEffect, useState } from "react";
import { api } from "../../convex/_generated/api";

/** How far this device's clock is from the server's, in milliseconds. */
export function useClockOffset(): number | null {
  const clock = useMutation(api.game.clock);
  const [offset, setOffset] = useState<number | null>(null);
  useEffect(() => {
    let live = true;
    const sent = Date.now();
    clock().then(
      (server) => live && setOffset(server - (sent + Date.now()) / 2),
      () => live && setOffset(0),
    );
    return () => void (live = false);
  }, [clock]);
  return offset;
}

/** The current server time, refreshed about 20 times a second while `running`. */
export function useServerNow(offset: number, running: boolean): number {
  const [now, setNow] = useState(() => Date.now() + offset);
  useEffect(() => {
    setNow(Date.now() + offset);
    if (!running) return;
    const timer = setInterval(() => setNow(Date.now() + offset), 50);
    return () => clearInterval(timer);
  }, [offset, running]);
  return now;
}
