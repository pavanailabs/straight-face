import { ConvexError, v } from "convex/values";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { internalMutation, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { lineKey, type Part } from "./content/cast";
import { CLIPS } from "./content/clips";
import { ROUNDS, roundById, type Round } from "./content/rounds";
import { limits } from "./limits";
import { VOTE_WINDOW_MS, spokenMs, timeline } from "../shared/timeline";

export const ROUNDS_PER_GAME = 3;
export const MAX_PLAYERS = 12;
const MAX_NAME = 16;
const MAX_VOTES = MAX_PLAYERS * ROUNDS_PER_GAME;
const POINTS_RIGHT = 100;
const POINTS_QUICK = 50;
/** If the host walks away, the game carries on by itself. */
const AUTO_NEXT_MS = 60_000;
// No vowels, so a code can't spell anything, and no letters that look like others.
const CODE_LETTERS = "BCDFGHJKMNPQRSTVWXZ";

function fail(message: string): never {
  throw new ConvexError(message);
}

function shuffle<T>(items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function newLineup() {
  return shuffle(ROUNDS)
    .slice(0, ROUNDS_PER_GAME)
    .map((r) => ({ roundId: r.id, order: shuffle([0, 1, 2]) }));
}

function cleanName(name: string): string {
  const cleaned = name.replace(/\s+/g, " ").trim().slice(0, MAX_NAME).trim();
  return cleaned || fail("Pick a name first.");
}

const clipFor = (round: Round, claim: number, part: Part) => CLIPS[lineKey(round.id, round.claims[claim].character, part)];

function checkToken(token: string) {
  if (token.length < 16 || token.length > 64) fail("Refresh the page and try again.");
}

async function findRoom(ctx: QueryCtx, code: string) {
  return await ctx.db
    .query("rooms")
    .withIndex("by_code", (q) => q.eq("code", code.trim().toUpperCase()))
    .unique();
}

async function findPlayer(ctx: QueryCtx, roomId: Id<"rooms">, token: string) {
  return await ctx.db
    .query("players")
    .withIndex("by_room_token", (q) => q.eq("roomId", roomId).eq("token", token))
    .unique();
}

async function playersIn(ctx: QueryCtx, roomId: Id<"rooms">) {
  return await ctx.db
    .query("players")
    .withIndex("by_room", (q) => q.eq("roomId", roomId))
    .take(MAX_PLAYERS);
}

async function votesIn(ctx: QueryCtx, room: Doc<"rooms">) {
  return await ctx.db
    .query("votes")
    .withIndex("by_room_round", (q) => q.eq("roomId", room._id).eq("roundIndex", room.roundIndex))
    .take(MAX_PLAYERS);
}

async function roomAndPlayer(ctx: QueryCtx, code: string, token: string) {
  const room = (await findRoom(ctx, code)) ?? fail("That room has closed.");
  const player = (await findPlayer(ctx, room._id, token)) ?? fail("Join the room first.");
  return { room, player };
}

async function startRound(ctx: MutationCtx, room: Doc<"rooms">, roundIndex: number, extra: Partial<Doc<"rooms">> = {}) {
  const { roundId, order } = (extra.lineup ?? room.lineup)[roundIndex];
  const round = roundById(roundId);
  const { totalMs } = timeline(order.map((i) => spokenMs(round.claims[i].line, clipFor(round, i, "line"))));
  const now = Date.now();
  const talkEndsAt = now + totalMs;
  // Alone, there's nobody to keep waiting, so there's no clock.
  const voteDeadline = room.mode === "party" ? talkEndsAt + VOTE_WINDOW_MS : undefined;
  await ctx.db.patch("rooms", room._id, {
    ...extra,
    status: "round",
    roundIndex,
    roundStartedAt: now,
    talkEndsAt,
    voteDeadline,
    lastActiveAt: now,
  });
  if (voteDeadline !== undefined) {
    await ctx.scheduler.runAt(voteDeadline, internal.game.closeVoting, { roomId: room._id, startedAt: now });
  }
}

async function reveal(ctx: MutationCtx, room: Doc<"rooms">) {
  await ctx.db.patch("rooms", room._id, { status: "reveal", lastActiveAt: Date.now() });
  if (room.mode === "party") {
    await ctx.scheduler.runAfter(AUTO_NEXT_MS, internal.game.autoNext, {
      roomId: room._id,
      startedAt: room.roundStartedAt!,
    });
  }
}

async function advance(ctx: MutationCtx, room: Doc<"rooms">) {
  if (room.roundIndex + 1 < room.lineup.length) {
    await startRound(ctx, room, room.roundIndex + 1);
  } else {
    await ctx.db.patch("rooms", room._id, { status: "final", lastActiveAt: Date.now() });
  }
}

/** The server's clock, so phones with a wrong clock still show the same words together. */
export const clock = mutation({
  args: {},
  returns: v.number(),
  handler: async () => Date.now(),
});

export const createRoom = mutation({
  args: { token: v.string(), name: v.string(), mode: v.union(v.literal("solo"), v.literal("party")) },
  returns: v.string(),
  handler: async (ctx, { token, name, mode }) => {
    checkToken(token);
    const cleaned = cleanName(name);
    const mine = await limits.limit(ctx, "createRoomPerBrowser", { key: token });
    const all = mine.ok ? await limits.limit(ctx, "createRoom") : mine;
    if (!all.ok) fail("That's a lot of games at once. Give it a minute.");

    let code = "";
    for (let tries = 0; ; tries++) {
      code = Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("");
      if (!(await findRoom(ctx, code))) break;
      if (tries > 20) fail("Couldn't open a room. Try again.");
    }
    const roomId = await ctx.db.insert("rooms", {
      code,
      mode,
      status: "lobby",
      lineup: newLineup(),
      roundIndex: 0,
      lastActiveAt: Date.now(),
    });
    const hostId = await ctx.db.insert("players", { roomId, token, name: cleaned, colour: 0, score: 0, right: 0 });
    await ctx.db.patch("rooms", roomId, { hostId });
    if (mode === "solo") await startRound(ctx, (await ctx.db.get("rooms", roomId))!, 0);
    return code;
  },
});

export const joinRoom = mutation({
  args: { code: v.string(), token: v.string(), name: v.string() },
  returns: v.null(),
  handler: async (ctx, { code, token, name }) => {
    checkToken(token);
    const room = (await findRoom(ctx, code)) ?? fail("No room has that code. Check it with whoever sent it.");
    const cleaned = cleanName(name);
    const existing = await findPlayer(ctx, room._id, token);
    if (existing) {
      await ctx.db.patch("players", existing._id, { name: cleaned });
      return null;
    }
    if (room.mode === "solo") fail("That's somebody's solo game. Start your own.");
    const { ok } = await limits.limit(ctx, "joinRoom");
    if (!ok) fail("Lots of people are joining. Try again in a moment.");
    const players = await playersIn(ctx, room._id);
    if (players.length >= MAX_PLAYERS) fail(`This room is full (${MAX_PLAYERS} players).`);
    if (players.some((p) => p.name.toLowerCase() === cleaned.toLowerCase())) fail("Someone in the room has that name already.");
    await ctx.db.insert("players", {
      roomId: room._id,
      token,
      name: cleaned,
      colour: players.length,
      score: 0,
      right: 0,
    });
    await ctx.db.patch("rooms", room._id, { lastActiveAt: Date.now() });
    return null;
  },
});

/** Starts the first game, or another one in the same room. */
export const start = mutation({
  args: { code: v.string(), token: v.string() },
  returns: v.null(),
  handler: async (ctx, { code, token }) => {
    const { room, player } = await roomAndPlayer(ctx, code, token);
    if (room.hostId !== player._id) fail("Only the host can start.");
    if (room.status !== "lobby" && room.status !== "final") return null;
    if (room.status === "final") {
      const old = await ctx.db
        .query("votes")
        .withIndex("by_room_round", (q) => q.eq("roomId", room._id))
        .take(MAX_VOTES);
      for (const vote of old) await ctx.db.delete("votes", vote._id);
      for (const p of await playersIn(ctx, room._id)) await ctx.db.patch("players", p._id, { score: 0, right: 0 });
      await startRound(ctx, room, 0, { lineup: newLineup() });
    } else {
      await startRound(ctx, room, 0);
    }
    return null;
  },
});

/** `position` is where the character stands on screen: 0, 1 or 2. */
export const vote = mutation({
  args: { code: v.string(), token: v.string(), roundIndex: v.number(), position: v.number() },
  returns: v.null(),
  handler: async (ctx, { code, token, roundIndex, position }) => {
    const { room, player } = await roomAndPlayer(ctx, code, token);
    if (room.status !== "round" || room.roundIndex !== roundIndex) return null;
    const { roundId, order } = room.lineup[room.roundIndex];
    const claim = order[position] ?? fail("Pick one of the three.");
    const already = await ctx.db
      .query("votes")
      .withIndex("by_player_round", (q) => q.eq("playerId", player._id).eq("roundIndex", room.roundIndex))
      .unique();
    if (already) return null;

    const now = Date.now();
    let points = 0;
    if (roundById(roundId).claims[claim].isTrue) {
      points = POINTS_RIGHT;
      if (room.voteDeadline !== undefined) {
        const left = Math.min(1, Math.max(0, (room.voteDeadline - now) / VOTE_WINDOW_MS));
        points += Math.round(POINTS_QUICK * left);
      }
      await ctx.db.patch("players", player._id, { score: player.score + points, right: player.right + 1 });
    }
    await ctx.db.insert("votes", {
      roomId: room._id,
      roundIndex: room.roundIndex,
      playerId: player._id,
      claim,
      points,
      votedAt: now,
    });
    const tally = await ctx.db
      .query("tallies")
      .withIndex("by_round", (q) => q.eq("roundId", roundId))
      .unique();
    if (tally) await ctx.db.patch("tallies", tally._id, { picks: tally.picks.map((n, i) => (i === claim ? n + 1 : n)) });
    else await ctx.db.insert("tallies", { roundId, picks: [0, 1, 2].map((i) => (i === claim ? 1 : 0)) });

    const [players, votes] = [await playersIn(ctx, room._id), await votesIn(ctx, room)];
    if (votes.length >= players.length) await reveal(ctx, room);
    else await ctx.db.patch("rooms", room._id, { lastActiveAt: now });
    return null;
  },
});

/** Moves on from the reveal. `roundIndex` makes a double tap harmless. */
export const next = mutation({
  args: { code: v.string(), token: v.string(), roundIndex: v.number() },
  returns: v.null(),
  handler: async (ctx, { code, token, roundIndex }) => {
    const { room, player } = await roomAndPlayer(ctx, code, token);
    if (room.hostId !== player._id) fail("Only the host can move on.");
    if (room.status !== "reveal" || room.roundIndex !== roundIndex) return null;
    await advance(ctx, room);
    return null;
  },
});

export const closeVoting = internalMutation({
  args: { roomId: v.id("rooms"), startedAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { roomId, startedAt }) => {
    const room = await ctx.db.get("rooms", roomId);
    if (room?.status === "round" && room.roundStartedAt === startedAt) await reveal(ctx, room);
    return null;
  },
});

export const autoNext = internalMutation({
  args: { roomId: v.id("rooms"), startedAt: v.number() },
  returns: v.null(),
  handler: async (ctx, { roomId, startedAt }) => {
    const room = await ctx.db.get("rooms", roomId);
    if (room?.status === "reveal" && room.roundStartedAt === startedAt) await advance(ctx, room);
    return null;
  },
});

/** Everything a player's screen shows. Answers and queries are only added at the reveal. */
export const view = query({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const room = await findRoom(ctx, code);
    if (!room) return null;
    const players = await playersIn(ctx, room._id);
    const me = players.find((p) => p.token === token);
    const playing = room.status === "round" || room.status === "reveal";
    const votes = playing ? await votesIn(ctx, room) : [];
    const showAnswers = room.status === "reveal";
    const { roundId, order } = room.lineup[room.roundIndex];
    const round = roundById(roundId);
    const myVote = me && votes.find((vote) => vote.playerId === me._id);
    const tally = showAnswers
      ? await ctx.db.query("tallies").withIndex("by_round", (q) => q.eq("roundId", roundId)).unique()
      : null;

    return {
      code: room.code,
      mode: room.mode,
      status: room.status,
      joined: me !== undefined,
      isHost: me !== undefined && room.hostId === me._id,
      players: players
        .map((p) => ({
          id: p._id,
          name: p.name,
          colour: p.colour,
          score: p.score,
          right: p.right,
          isMe: p._id === me?._id,
          isHost: p._id === room.hostId,
          hasVoted: votes.some((vote) => vote.playerId === p._id),
          // Points would give the answer away, so they wait for the reveal.
          points: showAnswers ? (votes.find((vote) => vote.playerId === p._id)?.points ?? 0) : null,
        }))
        .map((p) => (room.status === "round" ? { ...p, ...hideRunningScore(p.id, votes, p) } : p)),
      roundIndex: room.roundIndex,
      roundCount: room.lineup.length,
      round: playing
        ? {
            topic: round.topic,
            startedAt: room.roundStartedAt!,
            voteDeadline: room.voteDeadline ?? null,
            myPosition: myVote ? order.indexOf(myVote.claim) : null,
            claims: order.map((i) => ({
              character: round.claims[i].character,
              line: round.claims[i].line,
              claim: round.claims[i].claim,
              clip: clipFor(round, i, "line"),
            })),
          }
        : null,
      /** What the suspects will say next round, so phones can fetch it early. */
      upNext: showAnswers ? openingClips(room.lineup[room.roundIndex + 1]) : [],
      answer: showAnswers
        ? {
            table: round.table,
            claims: order.map((i) => ({
              isTrue: round.claims[i].isTrue,
              sql: round.claims[i].sql,
              quip: round.claims[i].quip,
              clip: clipFor(round, i, "quip"),
              votedBy: votes.filter((vote) => vote.claim === i).map((vote) => vote.playerId),
              picks: tally?.picks[i] ?? 0,
            })),
          }
        : null,
    };
  },
});

function openingClips(next: Doc<"rooms">["lineup"][number] | undefined) {
  if (!next) return [];
  const round = roundById(next.roundId);
  return next.order.map((i) => clipFor(round, i, "line")).filter((clip) => clip !== undefined).map(({ file, film }) => ({ file, film }));
}

/** Scores are saved as soon as someone votes. Until the reveal, show what they were before it. */
function hideRunningScore(id: Id<"players">, votes: Doc<"votes">[], player: { score: number; right: number }) {
  const vote = votes.find((x) => x.playerId === id);
  if (!vote || vote.points === 0) return { score: player.score, right: player.right };
  return { score: player.score - vote.points, right: player.right - 1 };
}

/** Deletes rooms nobody has touched for a day. */
export const sweep = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const stale = await ctx.db
      .query("rooms")
      .withIndex("by_lastActiveAt", (q) => q.lt("lastActiveAt", Date.now() - 24 * 60 * 60 * 1000))
      .take(50);
    for (const room of stale) {
      const votes = await ctx.db
        .query("votes")
        .withIndex("by_room_round", (q) => q.eq("roomId", room._id))
        .take(MAX_VOTES);
      for (const vote of votes) await ctx.db.delete("votes", vote._id);
      for (const player of await playersIn(ctx, room._id)) await ctx.db.delete("players", player._id);
      await ctx.db.delete("rooms", room._id);
    }
    if (stale.length === 50) await ctx.scheduler.runAfter(0, internal.game.sweep, {});
    return null;
  },
});
