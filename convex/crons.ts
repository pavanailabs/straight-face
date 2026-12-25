import { cronJobs } from "convex/server";
import { internal } from "./_generated/api";

const crons = cronJobs();
crons.interval("delete old rooms", { hours: 1 }, internal.game.sweep, {});
export default crons;
