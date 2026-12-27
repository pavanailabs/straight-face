import { HOUR, MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

// The game has no accounts, so these keep one script from filling the free plan.
export const limits = new RateLimiter(components.rateLimiter, {
  createRoom: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 120 },
  createRoomPerBrowser: { kind: "token bucket", rate: 6, period: MINUTE, capacity: 10 },
  // Each of these costs a little speech credit.
  takeStand: { kind: "token bucket", rate: 40, period: 10 * MINUTE, capacity: 40 },
  takeStandPerBrowser: { kind: "token bucket", rate: 5, period: 10 * MINUTE, capacity: 6 },
  judge: { kind: "token bucket", rate: 300, period: MINUTE, capacity: 400 },
  /** Films cost real money, so there are only a few a day whatever happens. */
  film: { kind: "fixed window", rate: 5, period: 24 * HOUR },
  /** Judges have their own films, so a busy day for everyone else can't use them up. */
  filmForJudges: { kind: "fixed window", rate: 12, period: 24 * HOUR },
  filmPerBrowser: { kind: "fixed window", rate: 3, period: 24 * HOUR },
  joinRoom: { kind: "token bucket", rate: 240, period: MINUTE, capacity: 300 },
});
