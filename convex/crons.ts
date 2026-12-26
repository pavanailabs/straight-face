import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("delete old rooms", { hours: 1 }, internal.game.sweep, {});
crons.interval("delete old recordings", { hours: 1 }, internal.stand.sweep, {});
export default crons;
