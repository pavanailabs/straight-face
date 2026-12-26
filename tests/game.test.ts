import { convexTest, type TestConvex } from "convex-test";
import rateLimiter from "@convex-dev/rate-limiter/test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { roundById } from "../convex/content/rounds";
import { ROUNDS_PER_GAME } from "../convex/game";
import schema from "../convex/schema";
import { VOTE_WINDOW_MS } from "../shared/timeline";

const modules = import.meta.glob("../convex/**/*.ts");
const ANA = "ana-ana-ana-ana-ana";
const BEN = "ben-ben-ben-ben-ben";

function setup() {
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  return t;
}
type T = TestConvex<typeof schema>;

async function truthPosition(t: T, code: string) {
  return await t.run(async (ctx) => {
    const room = (await ctx.db.query("rooms").withIndex("by_code", (q) => q.eq("code", code)).unique())!;
    const { roundId, order } = room.lineup[room.roundIndex];
    return order.findIndex((i) => roundById(roundId).claims[i].isTrue);
  });
}
const lieFrom = (truth: number) => (truth + 1) % 3;
const see = async (t: T, code: string, token: string) => (await t.query(api.game.view, { code, token }))!;

async function partyOfTwo(t: T) {
  const code = await t.mutation(api.game.createRoom, { token: ANA, name: "Ana", mode: "party" });
  await t.mutation(api.game.joinRoom, { code, token: BEN, name: "Ben" });
  await t.mutation(api.game.start, { code, token: ANA });
  return code;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("secrecy", () => {
  test("nothing sent before the reveal gives the answer away", async () => {
    const t = setup();
    const code = await partyOfTwo(t);
    const truth = await truthPosition(t, code);
    await t.mutation(api.game.vote, { code, token: ANA, roundIndex: 0, position: truth });
    const ben = await see(t, code, BEN);
    expect(ben.status).toBe("round");
    expect(ben.answer).toBeNull();
    const sent = JSON.stringify(ben);
    for (const secret of ["isTrue", "claim_is_true", "SELECT", "quip", ANA, BEN]) expect(sent).not.toContain(secret);
    const ana = ben.players.find((p) => p.name === "Ana")!;
    expect(ana).toMatchObject({ hasVoted: true, score: 0, right: 0, points: null });
  });

  test("the reveal has the queries, and exactly one true claim", async () => {
    const t = setup();
    const code = await t.mutation(api.game.createRoom, { token: ANA, name: "Ana", mode: "solo" });
    const truth = await truthPosition(t, code);
    await t.mutation(api.game.vote, { code, token: ANA, roundIndex: 0, position: truth });
    const { answer, status } = await see(t, code, ANA);
    expect(status).toBe("reveal");
    expect(answer!.claims.map((c) => c.isTrue).indexOf(true)).toBe(truth);
    expect(answer!.claims.filter((c) => c.isTrue)).toHaveLength(1);
    expect(answer!.claims.every((c) => c.sql.includes("claim_is_true"))).toBe(true);
    expect(answer!.claims[truth].picks).toBe(1);
  });
});

describe("a game with friends", () => {
  test("two players finish every round and the better guesser wins", async () => {
    const t = setup();
    const code = await partyOfTwo(t);
    for (let i = 0; i < ROUNDS_PER_GAME; i++) {
      const truth = await truthPosition(t, code);
      await t.mutation(api.game.vote, { code, token: ANA, roundIndex: i, position: truth });
      expect((await see(t, code, BEN)).status).toBe("round");
      await t.mutation(api.game.vote, { code, token: BEN, roundIndex: i, position: lieFrom(truth) });
      expect((await see(t, code, BEN)).status).toBe("reveal");
      await t.mutation(api.game.next, { code, token: ANA, roundIndex: i });
    }
    const end = await see(t, code, BEN);
    expect(end.status).toBe("final");
    expect(end.players.map((p) => [p.name, p.right])).toEqual([["Ana", ROUNDS_PER_GAME], ["Ben", 0]]);
    expect(end.players[0].score).toBe(ROUNDS_PER_GAME * 150);

    await t.mutation(api.game.start, { code, token: ANA });
    const again = await see(t, code, BEN);
    expect(again).toMatchObject({ status: "round", roundIndex: 0 });
    expect(again.players.every((p) => p.score === 0 && !p.hasVoted)).toBe(true);
  });

  test("voting closes by itself when someone never votes", async () => {
    const t = setup();
    const code = await partyOfTwo(t);
    await t.mutation(api.game.vote, { code, token: ANA, roundIndex: 0, position: 0 });
    const { round } = await see(t, code, ANA);
    vi.advanceTimersByTime(round!.voteDeadline! - Date.now() - 1000);
    await t.finishInProgressScheduledFunctions();
    expect((await see(t, code, ANA)).status).toBe("round");
    vi.advanceTimersByTime(2000);
    await t.finishInProgressScheduledFunctions();
    expect((await see(t, code, ANA)).status).toBe("reveal");
  });

  test("a slow right answer earns less than a quick one, and never less than 100", async () => {
    const t = setup();
    const code = await partyOfTwo(t);
    const truth = await truthPosition(t, code);
    await t.mutation(api.game.vote, { code, token: ANA, roundIndex: 0, position: truth });
    const { round } = await see(t, code, ANA);
    vi.advanceTimersByTime(round!.voteDeadline! - Date.now() - VOTE_WINDOW_MS / 4);
    await t.mutation(api.game.vote, { code, token: BEN, roundIndex: 0, position: truth });
    const { players } = await see(t, code, ANA);
    expect(players.map((p) => p.score)).toEqual([150, 113]);
  });

  test("an old timer can't end a later round", async () => {
    const t = setup();
    const code = await partyOfTwo(t);
    const first = (await see(t, code, ANA)).round!;
    for (const token of [ANA, BEN]) await t.mutation(api.game.vote, { code, token, roundIndex: 0, position: 0 });
    vi.advanceTimersByTime(first.voteDeadline! - Date.now() - 500);
    await t.mutation(api.game.next, { code, token: ANA, roundIndex: 0 });
    vi.advanceTimersByTime(1000);
    await t.finishInProgressScheduledFunctions();
    expect(await see(t, code, ANA)).toMatchObject({ status: "round", roundIndex: 1 });
    // The second round's own timer still works.
    vi.advanceTimersByTime(60_000);
    await t.finishInProgressScheduledFunctions();
    expect(await see(t, code, ANA)).toMatchObject({ status: "reveal", roundIndex: 1 });
  });

  test("the game carries on if the host leaves during a reveal", async () => {
    const t = setup();
    const code = await partyOfTwo(t);
    for (const token of [ANA, BEN]) await t.mutation(api.game.vote, { code, token, roundIndex: 0, position: 0 });
    vi.advanceTimersByTime(61_000);
    await t.finishInProgressScheduledFunctions();
    expect(await see(t, code, BEN)).toMatchObject({ status: "round", roundIndex: 1 });
  });

  test("old rooms are swept away with everything in them, and fresh ones stay", async () => {
    const t = setup();
    const old = await partyOfTwo(t);
    await t.mutation(api.game.vote, { code: old, token: ANA, roundIndex: 0, position: 0 });
    vi.advanceTimersByTime(25 * 60 * 60 * 1000);
    await t.finishInProgressScheduledFunctions();
    await t.run(async (ctx) => {
      const room = (await ctx.db.query("rooms").first())!;
      await ctx.db.patch("rooms", room._id, { lastActiveAt: Date.now() - 25 * 60 * 60 * 1000 });
    });
    const fresh = await t.mutation(api.game.createRoom, { token: BEN, name: "Ben", mode: "party" });
    await t.mutation(internal.game.sweep, {});
    expect(await t.query(api.game.view, { code: old, token: ANA })).toBeNull();
    expect(await t.query(api.game.view, { code: fresh, token: BEN })).not.toBeNull();
    expect(await t.run(async (ctx) => (await ctx.db.query("votes").take(5)).length)).toBe(0);
  });
});

describe("rules", () => {
  test("a second vote changes nothing", async () => {
    const t = setup();
    const code = await partyOfTwo(t);
    const truth = await truthPosition(t, code);
    await t.mutation(api.game.vote, { code, token: ANA, roundIndex: 0, position: lieFrom(truth) });
    await t.mutation(api.game.vote, { code, token: ANA, roundIndex: 0, position: truth });
    await t.mutation(api.game.vote, { code, token: BEN, roundIndex: 0, position: truth });
    const { players } = await see(t, code, ANA);
    expect(players.map((p) => p.right)).toEqual([0, 1]);
  });

  test("only the host starts and moves on, and strangers can't vote", async () => {
    const t = setup();
    const code = await t.mutation(api.game.createRoom, { token: ANA, name: "Ana", mode: "party" });
    await t.mutation(api.game.joinRoom, { code, token: BEN, name: "Ben" });
    await expect(t.mutation(api.game.start, { code, token: BEN })).rejects.toThrow("Only the host");
    await t.mutation(api.game.start, { code, token: ANA });
    await expect(t.mutation(api.game.vote, { code, token: "somebody-else-here", roundIndex: 0, position: 0 })).rejects.toThrow("Join the room");
    for (const token of [ANA, BEN]) await t.mutation(api.game.vote, { code, token, roundIndex: 0, position: 1 });
    await expect(t.mutation(api.game.next, { code, token: BEN, roundIndex: 0 })).rejects.toThrow("Only the host");
  });

  test("rooms fill up, names can't repeat, and solo games stay private", async () => {
    const t = setup();
    const code = await t.mutation(api.game.createRoom, { token: ANA, name: "Ana", mode: "party" });
    const join = (n: number, name = `Player ${n}`) => t.mutation(api.game.joinRoom, { code, token: `player-number-${n}-token`, name });
    await expect(join(1, " ana ")).rejects.toThrow("that name already");
    await expect(join(1, "   ")).rejects.toThrow("Pick a name");
    for (let n = 1; n < 12; n++) await join(n);
    await expect(join(12)).rejects.toThrow("full");
    const solo = await t.mutation(api.game.createRoom, { token: BEN, name: "Ben", mode: "solo" });
    await expect(t.mutation(api.game.joinRoom, { code: solo, token: ANA, name: "Ana" })).rejects.toThrow("solo game");
  });

  test("one browser can't open endless rooms", async () => {
    const t = setup();
    const open = () => t.mutation(api.game.createRoom, { token: ANA, name: "Ana", mode: "solo" });
    for (let i = 0; i < 10; i++) await open();
    await expect(open()).rejects.toThrow("Give it a minute");
  });
});
