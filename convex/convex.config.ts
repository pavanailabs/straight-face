import rateLimiter from "@convex-dev/rate-limiter/convex.config";
import { defineApp } from "convex/server";
import { v } from "convex/values";

const app = defineApp({
  env: {
    // Only the studio needs these (convex/studio.ts). The game runs without them.
    ASSEMBLYAI_API_KEY: v.optional(v.string()),
    HEDRA_API_KEY: v.optional(v.string()),
  },
});
app.use(rateLimiter);
export default app;
