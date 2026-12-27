import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export const roomStatus = v.union(
  v.literal("lobby"),
  v.literal("round"),
  v.literal("reveal"),
  v.literal("final"),
);

export const character = v.union(
  v.literal("vinnie"),
  v.literal("marguerite"),
  v.literal("doug"),
  v.literal("biscuit"),
  v.literal("pip"),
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

  /** Players who took the stand: what they claimed, and how they said it. */
  statements: defineTable({
    /** The secret part of the link. Anyone who has it can listen and vote. */
    slug: v.string(),
    token: v.string(),
    name: v.string(),
    character,
    claim: v.object({ topic: v.union(v.literal("dogs"), v.literal("restaurants"), v.literal("trees")), a: v.string(), b: v.string() }),
    /** Whether the claim is true, and the two counts behind it. */
    isTrue: v.boolean(),
    counts: v.array(v.number()),
    /** Set when the suspect says it for a player without a microphone. */
    typed: v.boolean(),
    /** Made through the judges' link, which has films set aside for it. */
    reserved: v.optional(v.boolean()),
    /** Never deleted by the three-day clean-up. */
    kept: v.optional(v.boolean()),
    status: v.union(v.literal("listening"), v.literal("ready"), v.literal("failed")),
    problem: v.optional(v.string()),
    audio: v.optional(v.id("_storage")),
    audioMs: v.optional(v.number()),
    words: v.optional(v.array(v.object({ text: v.string(), start: v.number(), end: v.number() }))),
    wobble: v.optional(v.number()),
    /** The room it was made in, if any. */
    roomCode: v.optional(v.string()),
    film: v.optional(v.id("takes")),
  })
    .index("by_slug", ["slug"])
    .index("by_kept", ["kept"])
    .index("by_room", ["roomCode"]),

  verdicts: defineTable({
    statementId: v.id("statements"),
    token: v.string(),
    name: v.string(),
    believes: v.boolean(),
  }).index("by_statement_token", ["statementId", "token"]),

  /** How often people, and the joke lie detector, have been right. One row. */
  record: defineTable({
    people: v.number(),
    peopleRight: v.number(),
    detector: v.number(),
    detectorRight: v.number(),
  }),

  /** Portraits and talking clips being made in the studio. Players never see this table. */
  takes: defineTable({
    kind: v.union(v.literal("portrait"), v.literal("clip"), v.literal("player"), v.literal("test")),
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
    /** The picture to bring to life, and how it should act. */
    portrait: v.optional(v.string()),
    direction: v.optional(v.string()),
    /** How much of the recording to film. Silence at the end costs money too. */
    filmMs: v.optional(v.number()),
    audio: v.optional(v.id("_storage")),
    audioMs: v.optional(v.number()),
    words: v.optional(v.array(v.object({ word: v.string(), start: v.number(), end: v.number() }))),
    /** Hedra's price for the job, saved before it's sent. */
    costUsd: v.optional(v.number()),
    /** Paid for with the money set aside for judges. */
    reserved: v.optional(v.boolean()),
    jobId: v.optional(v.string()),
    /** When Hedra started, when it expects to finish, and when it did. */
    sentAt: v.optional(v.number()),
    readyAt: v.optional(v.number()),
    doneAt: v.optional(v.number()),
    output: v.optional(v.id("_storage")),
    error: v.optional(v.string()),
  }).index("by_key", ["key"]),
});
