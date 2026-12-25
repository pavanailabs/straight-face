import { MINUTE, RateLimiter } from "@convex-dev/rate-limiter";
import { components } from "./_generated/api";

// The game has no accounts, so these keep one script from filling the free plan.
export const limits = new RateLimiter(components.rateLimiter, {
  createRoom: { kind: "token bucket", rate: 60, period: MINUTE, capacity: 120 },
  createRoomPerBrowser: { kind: "token bucket", rate: 6, period: MINUTE, capacity: 10 },
  joinRoom: { kind: "token bucket", rate: 240, period: MINUTE, capacity: 300 },
});
