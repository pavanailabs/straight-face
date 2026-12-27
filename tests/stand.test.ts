import rateLimiter from "@convex-dev/rate-limiter/test";
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { puppet } from "../convex/content/cast";
import schema from "../convex/schema";
import { PLAYER_LIMIT_USD, SET_ASIDE_USD, toWav } from "../convex/studio";

const modules = import.meta.glob("../convex/**/*.ts");
// Shrinking a film needs a real one. Without the tool, the server keeps the film as it is.
vi.mock("@ffmpeg-installer/ffmpeg", () => ({ default: { path: "/no-such-tool" } }));
const ANA = "ana-ana-ana-ana-ana";
const BEN = "ben-ben-ben-ben-ben";
const CAT = "cat-cat-cat-cat-cat";
const TRUE_CLAIM = { topic: "dogs", a: "Kevin", b: "Fido" } as const;
const LIE = { topic: "dogs", a: "Fido", b: "Kevin" } as const;

/** Pretend AssemblyAI and Hedra. `heard` is what the player seems to have said. */
function fakeServices({ heard = "New York has more dogs called Kevin than Fido", cost = 0.15 } = {}) {
  const calls: string[] = [];
  const directions: string[] = [];
  const json = (body: unknown) => new Response(JSON.stringify(body));
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    calls.push(url);
    if (url.endsWith("/models/hedra-avatar")) directions.push(JSON.parse(String(init.body)).input.prompt);
    if (url === "https://sync.assemblyai.com/v1/transcribe") {
      const words = heard.split(" ").filter(Boolean).map((text, i) => ({ text, start: 300 + i * 320, end: 560 + i * 320, confidence: 0.9 }));
      return json({ text: heard, words, audio_duration_ms: 4000 });
    }
    if (url.includes("tts.us.assemblyai.com")) {
      const events = [{ type: "Audio", audio: btoa("\0".repeat(4800)) }, { type: "WordBoundaries", words: [{ word: "New", start: 1, end: 9 }] }];
      return new Response(events.map((e) => `data: ${JSON.stringify(e)}\n\n`).join(""));
    }
    if (url.endsWith("/files")) return json({ url: "https://files.test/1" });
    if (url.endsWith("/estimate")) return json({ cost });
    if (url.includes("/models/")) return json({ job_id: "job_1" });
    if (url.includes("/jobs/")) return json({ status: "COMPLETED", outputs: [{ status: "COMPLETED", url: "https://cdn.test/v.mp4" }] });
    if (url === "https://cdn.test/v.mp4") return new Response("film");
    throw new Error(`Unexpected request: ${url}`);
  });
  return Object.assign(calls, { directions });
}
function setup() {
  const t = convexTest(schema, modules);
  rateLimiter.register(t);
  return t;
}
type T = ReturnType<typeof setup>;
const recording = async (bytes = 3200) => await toWav(new Uint8Array(bytes)).arrayBuffer();
const settle = (t: T) => t.finishAllScheduledFunctions(vi.runAllTimers);
async function testify(t: T, claim: typeof TRUE_CLAIM | typeof LIE = TRUE_CLAIM, token = ANA, reserved = false) {
  const slug = await t.action(api.stand.testify, { token, name: "Ana", character: "doug", claim, audio: await recording(), reserved });
  await settle(t);
  return slug;
}
const see = async (t: T, slug: string, token: string) => (await t.query(api.stand.view, { slug, token }))!;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("ASSEMBLYAI_API_KEY", "aai-secret");
  vi.stubEnv("HEDRA_API_KEY", "hedra-secret");
  vi.stubEnv("PLAYER_FILMS", "on");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("taking the stand", () => {
  test("the words arrive, and only voters and the speaker learn the truth", async () => {
    fakeServices();
    const t = setup();
    const slug = await testify(t);
    const ben = await see(t, slug, BEN);
    expect(ben).toMatchObject({ status: "ready", isMine: false, answer: null, myVerdict: null });
    expect(ben.words).toHaveLength(9);
    expect(ben.audioUrl).toBeTruthy();
    expect(JSON.stringify(ben)).not.toMatch(/isTrue|counts|wobble|ana-ana/);
    expect((await see(t, slug, ANA)).answer).toMatchObject({ isTrue: true });

    await t.mutation(api.stand.judge, { slug, token: BEN, name: "Ben", believes: false });
    expect((await see(t, slug, BEN)).answer).toMatchObject({ isTrue: true, verdicts: [{ name: "Ben", believes: false, isMe: true }], record: { people: 1, peopleRight: 0 } });
    expect((await see(t, slug, CAT)).answer).toBeNull();
    expect((await see(t, slug, CAT)).juryCount).toBe(1);
  });

  test("one vote each, and nobody judges themselves", async () => {
    fakeServices();
    const t = setup();
    const slug = await testify(t, LIE);
    await t.mutation(api.stand.judge, { slug, token: BEN, name: "Ben", believes: false });
    await t.mutation(api.stand.judge, { slug, token: BEN, name: "Ben", believes: true });
    const { answer } = await see(t, slug, ANA);
    expect(answer).toMatchObject({ isTrue: false, verdicts: [{ believes: false }], record: { people: 1, peopleRight: 1 } });
    await expect(t.mutation(api.stand.judge, { slug, token: ANA, name: "Ana", believes: true })).rejects.toThrow("judge yourself");
  });

  test("refuses claims the records can't settle and recordings that are too big", async () => {
    const calls = fakeServices();
    const t = setup();
    const send = async (claim: { topic: "dogs"; a: string; b: string }, audio: ArrayBuffer) => t.action(api.stand.testify, { token: ANA, name: "Ana", character: "doug", claim, audio });
    await expect(send({ topic: "dogs", a: "Xyzzyx", b: "Fido" }, await recording())).rejects.toThrow("no record");
    await expect(send({ topic: "dogs", a: "Fido", b: "fido" }, await recording())).rejects.toThrow("equal");
    await expect(send(TRUE_CLAIM, await recording(400_000))).rejects.toThrow("under ten seconds");
    await expect(send(TRUE_CLAIM, new ArrayBuffer(2000))).rejects.toThrow("won't work");
    expect(calls).toHaveLength(0);
  });

  test("silence is explained, and can't be voted on", async () => {
    fakeServices({ heard: "um" });
    const t = setup();
    const slug = await testify(t);
    expect(await see(t, slug, ANA)).toMatchObject({ status: "failed", problem: expect.stringContaining("microphone") });
    await expect(t.mutation(api.stand.judge, { slug, token: BEN, name: "Ben", believes: true })).rejects.toThrow("ready");
  });

  test("without a microphone the suspect reads it out, and the detector stays out of it", async () => {
    const calls = fakeServices();
    const t = setup();
    const slug = await t.action(api.stand.testify, { token: ANA, name: "Ana", character: "pip", claim: LIE });
    await settle(t);
    expect(await see(t, slug, ANA)).toMatchObject({ status: "ready", typed: true, answer: { record: null } });
    expect(calls.every((url) => url.includes("tts"))).toBe(true);
  });

  test("one browser can't use up the speech credit", async () => {
    fakeServices();
    const t = setup();
    for (let i = 0; i < 6; i++) await testify(t);
    await expect(testify(t)).rejects.toThrow("needs a break");
    await testify(t, TRUE_CLAIM, BEN);
  });

  test("statements made in a room show up there", async () => {
    fakeServices();
    const t = setup();
    const code = await t.mutation(api.game.createRoom, { token: ANA, name: "Ana", mode: "party" });
    const slug = await t.action(api.stand.testify, { token: ANA, name: "Ana", character: "doug", claim: LIE, audio: await recording(), roomCode: code });
    expect(await t.query(api.stand.inRoom, { code, token: BEN })).toEqual([]);
    await settle(t);
    expect(await t.query(api.stand.inRoom, { code, token: BEN })).toEqual([{ slug, name: "Ana", character: "doug", isMine: false }]);
  });
});

describe("films and forgetting", () => {
  async function withPortrait(t: T) {
    for (const pose of ["calm", "cracking"] as const) {
      const output = await t.run((ctx) => ctx.storage.store(new Blob([pose])));
      await t.mutation(internal.studio.addPortrait, { name: puppet("doug", pose), output });
    }
  }
  const filmsOrdered = (calls: string[]) => calls.filter((url) => url.endsWith("/models/hedra-avatar")).length;

  test("every statement is filmed once, by itself", async () => {
    const calls = fakeServices();
    const t = setup();
    await withPortrait(t);
    const slug = await testify(t);
    expect((await see(t, slug, BEN)).film).toEqual({ status: "done", url: expect.any(String), readyAt: expect.any(Number) });
    expect(filmsOrdered(calls)).toBe(1);
  });

  test("the film is directed by how it was said, and never by the truth", async () => {
    const t = setup();
    await withPortrait(t);
    const smooth = fakeServices();
    await testify(t, TRUE_CLAIM, ANA);
    await testify(t, LIE, BEN);
    expect(smooth.directions[0]).toContain("completely relaxed");
    expect(smooth.directions[1]).toBe(smooth.directions[0]);
    const shaky = fakeServices({ heard: "New York has um more dogs called uh Fido than um uh Kevin" });
    await testify(t, LIE, ANA);
    await testify(t, TRUE_CLAIM, BEN);
    expect(shaky.directions[0]).toContain("panicking");
    expect(shaky.directions[1]).toBe(shaky.directions[0]);
    // Nerves pick the puppet too, whoever was lying.
    const { takes } = await t.query(internal.studio.takes, {});
    expect(takes.filter((x) => x.kind === "player").map((x) => x.portrait).reverse()).toEqual(["doug-puppet", "doug-puppet", "doug-puppet-cracking", "doug-puppet-cracking"]);
    expect([...smooth.directions, ...shaky.directions].join(" ")).not.toMatch(/\b(lie|lying|liar|true|truth|honest)\b/i);
  });

  test("one um is enough to bring out the nervous puppet", async () => {
    fakeServices({ heard: "New York has um more dogs called Fido than Kevin" });
    const t = setup();
    await withPortrait(t);
    await testify(t, LIE);
    const { takes } = await t.query(internal.studio.takes, {});
    expect(takes.find((x) => x.kind === "player")!.portrait).toBe("doug-puppet-cracking");
  });

  test("nobody is told what the film was directed to do", async () => {
    fakeServices({ heard: "New York has um more dogs called uh Fido than um uh Kevin" });
    const t = setup();
    await withPortrait(t);
    const slug = await testify(t, LIE);
    expect(JSON.stringify(await see(t, slug, BEN))).not.toMatch(/panicking|isTrue|wobble|counts/);
  });

  test("films stop when the players' budget is used up, and the drawing takes over", async () => {
    const calls = fakeServices({ cost: (PLAYER_LIMIT_USD - SET_ASIDE_USD) * 0.6 });
    const t = setup();
    await withPortrait(t);
    expect((await see(t, await testify(t, TRUE_CLAIM, ANA), ANA)).film!.status).toBe("done");
    expect((await see(t, await testify(t, TRUE_CLAIM, BEN), BEN)).film!.status).toBe("failed");
    expect(filmsOrdered(calls)).toBe(1);
  });

  test("judges still get films once everyone else has used theirs", async () => {
    const calls = fakeServices({ cost: (PLAYER_LIMIT_USD - SET_ASIDE_USD) * 0.96 });
    const t = setup();
    await withPortrait(t);
    expect((await see(t, await testify(t, TRUE_CLAIM, ANA), ANA)).film!.status).toBe("done");
    expect((await see(t, await testify(t, TRUE_CLAIM, BEN), BEN)).film).toBeNull();
    expect((await t.query(api.stand.front, {})).filming).toBe(false);
    expect((await t.query(api.stand.front, { reserved: true })).filming).toBe(true);
    expect((await see(t, await testify(t, TRUE_CLAIM, BEN, true), BEN)).film!.status).toBe("done");
    expect(filmsOrdered(calls)).toBe(2);
    // The two together never pass the players' total.
    expect((await see(t, await testify(t, TRUE_CLAIM, ANA, true), ANA)).film?.status).not.toBe("done");
  });

  test("one browser only gets a few films a day", async () => {
    const calls = fakeServices();
    const t = setup();
    await withPortrait(t);
    for (const expected of ["done", "done", "done", undefined]) expect((await see(t, await testify(t), ANA)).film?.status).toBe(expected);
    expect(filmsOrdered(calls)).toBe(3);
  });

  test("nobody is promised a film once the day's films are used up", async () => {
    const calls = fakeServices();
    const t = setup();
    await withPortrait(t);
    expect((await t.query(api.stand.front, {})).filming).toBe(true);
    for (let i = 0; i < 6; i++) await testify(t, TRUE_CLAIM, `player-number-${i}-token`);
    expect(filmsOrdered(calls)).toBe(5);
    expect((await t.query(api.stand.front, {})).filming).toBe(false);
    expect((await t.query(api.stand.front, { reserved: true })).filming).toBe(true);
  });

  test("deleting removes the voice, the film and the votes, but remembers the cost", async () => {
    fakeServices();
    const t = setup();
    await withPortrait(t);
    const slug = await testify(t);
    await t.mutation(api.stand.judge, { slug, token: BEN, name: "Ben", believes: true });
    await expect(t.mutation(api.stand.remove, { slug, token: BEN })).rejects.toThrow("Only the person");
    await t.mutation(api.stand.remove, { slug, token: ANA });
    expect(await t.query(api.stand.view, { slug, token: ANA })).toBeNull();
    const left = await t.run(async (ctx) => ({ files: await ctx.db.system.query("_storage").collect(), verdicts: await ctx.db.query("verdicts").collect(), takes: await ctx.db.query("takes").collect() }));
    // Only the two puppets are left.
    expect(left.files).toHaveLength(2);
    expect(left.verdicts).toHaveLength(0);
    expect(left.takes.find((x) => x.kind === "player")).toMatchObject({ costUsd: 0.15 });
  });

  test("nothing is filmed until it's switched on", async () => {
    const calls = fakeServices();
    vi.stubEnv("PLAYER_FILMS", "");
    const t = setup();
    await withPortrait(t);
    expect((await see(t, await testify(t), ANA)).film).toBeNull();
    expect(calls.some((url) => url.includes("hedra"))).toBe(false);
  });

  test("a kept example outlives the clean-up and is offered to visitors", async () => {
    fakeServices();
    const t = setup();
    expect(await t.query(api.stand.example, {})).toBeNull();
    const slug = await testify(t);
    await t.mutation(internal.stand.keep, { slug, keep: true });
    vi.advanceTimersByTime(10 * 24 * 60 * 60 * 1000);
    await t.mutation(internal.stand.sweep, {});
    expect(await t.query(api.stand.example, {})).toBe(slug);
  });

  test("recordings are deleted after three days", async () => {
    fakeServices();
    const t = setup();
    const slug = await testify(t);
    await t.mutation(internal.stand.sweep, {});
    expect(await see(t, slug, ANA)).toBeTruthy();
    vi.advanceTimersByTime(3 * 24 * 60 * 60 * 1000 + 1000);
    await t.mutation(internal.stand.sweep, {});
    expect(await t.query(api.stand.view, { slug, token: ANA })).toBeNull();
  });
});

describe("the um test", () => {
  const wav = async () => btoa(String.fromCharCode(...new Uint8Array(await recording())));

  test("a recording gets the puppet a player's would, and nothing is filmed or kept", async () => {
    const calls = fakeServices({ heard: "New York has more dogs called Kevin than Fido" });
    const t = setup();
    expect(await t.action(internal.measure.hear, { wav: await wav(), a: "Kevin", b: "Fido" })).toMatchObject({ puppet: "calm", tells: [] });
    fakeServices({ heard: "New York has um more dogs called Kevin than Fido" });
    expect(await t.action(internal.measure.hear, { wav: await wav(), a: "Kevin", b: "Fido" })).toMatchObject({ puppet: "cracking", tells: ["filler"] });
    expect([...calls]).toEqual(["https://sync.assemblyai.com/v1/transcribe"]);
    expect(await t.run(async (ctx) => [...(await ctx.db.query("statements").take(1)), ...(await ctx.db.query("takes").take(1))])).toEqual([]);
  });

  test("a recording longer than a player's is refused", async () => {
    fakeServices();
    const long = btoa("\0".repeat(340_001));
    await expect(setup().action(internal.measure.hear, { wav: long, a: "Kevin", b: "Fido" })).rejects.toThrow("Longer");
  });
});
