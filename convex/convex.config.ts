import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    // The stand and the studio need these. The warm-up game runs without them.
    ASSEMBLYAI_API_KEY: v.optional(v.string()),
    HEDRA_API_KEY: v.optional(v.string()),
    // Players can only order films of themselves when this is "on".
    PLAYER_FILMS: v.optional(v.string()),
  },
});
app.use(rateLimiter);
export default app;
