import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const roomStatus = v.union(
  v.literal("lobby"),
  v.literal("round"),
  v.literal("reveal"),
  v.literal("final"),
);

export default defineSchema({
  rooms: defineTable({
    code: v.string(),
    mode: v.union(v.literal("solo"), v.literal("party")),
    status: roomStatus,
    hostId: v.optional(v.id("players")),
    /** The rounds of this game, and the order the three characters stand in. */
    lineup: v.array(v.object({ roundId: v.string(), order: v.array(v.number()) })),
    roundIndex: v.number(),
    /** Also identifies the round to scheduled jobs, so a late one can't touch the next round. */
    roundStartedAt: v.optional(v.number()),
    talkEndsAt: v.optional(v.number()),
    voteDeadline: v.optional(v.number()),
    lastActiveAt: v.number(),
  })
    .index("by_code", ["code"])
    .index("by_lastActiveAt", ["lastActiveAt"]),

  players: defineTable({
    roomId: v.id("rooms"),
    /** Secret kept in the player's browser. Never returned by a query. */
    token: v.string(),
    name: v.string(),
    colour: v.number(),
    score: v.number(),
    right: v.number(),
  })
    .index("by_room", ["roomId"])
    .index("by_room_token", ["roomId", "token"]),

  votes: defineTable({
    roomId: v.id("rooms"),
    roundIndex: v.number(),
    playerId: v.id("players"),
    /** Position in the round's claims as written, not as shown. */
    claim: v.number(),
    points: v.number(),
    votedAt: v.number(),
  })
    .index("by_room_round", ["roomId", "roundIndex"])
    .index("by_player_round", ["playerId", "roundIndex"]),

  /** How everyone who has ever played a round voted. */
  tallies: defineTable({
    roundId: v.string(),
    picks: v.array(v.number()),
  }).index("by_round", ["roundId"]),

  /** Portraits and talking clips being made in the studio. Players never see this table. */
  takes: defineTable({
    kind: v.union(v.literal("portrait"), v.literal("clip")),
    /** A portrait's name, or the key of a spoken line. */
    key: v.string(),
    status: v.union(
      v.literal("queued"),
      v.literal("spoken"),
      v.literal("filming"),
      v.literal("done"),
      v.literal("failed"),
    ),
    voice: v.optional(v.string()),
    model: v.optional(v.string()),
    audio: v.optional(v.id("_storage")),
    audioMs: v.optional(v.number()),
    words: v.optional(v.array(v.object({ word: v.string(), start: v.number(), end: v.number() }))),
    /** Hedra's price for the job, saved before it's sent. */
    costUsd: v.optional(v.number()),
    jobId: v.optional(v.string()),
    output: v.optional(v.id("_storage")),
    error: v.optional(v.string()),
  }).index("by_key", ["key"]),
});
