import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { internal } from "../convex/_generated/api";
import { CASTING, lineKey, puppet, spokenLine } from "../convex/content/cast";
import { ROUNDS } from "../convex/content/rounds";
import schema from "../convex/schema";
import { SPEND_LIMIT_USD, toWav } from "../convex/studio";

const modules = import.meta.glob("../convex/**/*.ts");
// Shrinking a film needs a real one. Without the tool, the server keeps the film as it is.
vi.mock("@ffmpeg-installer/ffmpeg", () => ({ default: { path: "/no-such-tool" } }));
const KEY = "dog-names/doug/line";

// Stand-ins for both services, so tests never spend anything.
function fakeServices({ cost = 0.2, jobs = ["IN_PROGRESS", "COMPLETED"], busy = 0 }: { cost?: number; jobs?: string[]; busy?: number } = {}) {
  const calls: { url: string; auth: string | null }[] = [];
  let polls = 0;
  const reply = (body: unknown) => new Response(JSON.stringify(body), { status: 200 });
  vi.stubGlobal("fetch", async (url: string, init: RequestInit = {}) => {
    if (url.startsWith("https://api.hedra.com") && busy-- > 0) return new Response(JSON.stringify({ error: { retry_after: 29 } }), { status: 429 });
    calls.push({ url, auth: new Headers(init.headers).get("Authorization") });
    if (url.startsWith("https://tts.us.assemblyai.com")) {
      const events = [
        { type: "Audio", audio: btoa("\0".repeat(48_000)) },
        { type: "WordBoundaries", words: [{ word: "As", start: 10, end: 90, confidence: 1 }] },
        { type: "Termination" },
      ];
      return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""));
    }
    if (url.endsWith("/files")) return reply({ url: "https://files.test/1" });
    if (url.endsWith("/estimate")) return reply({ cost });
    if (url.includes("/models/")) return reply({ job_id: "job_1" });
    if (url.endsWith("/status")) return reply({ status: jobs[Math.min(polls++, jobs.length - 1)], estimated_completion_at: "2026-12-27T10:00:00Z" });
    if (url.includes("/jobs/")) {
      const status = jobs[jobs.length - 1];
      return reply({ status, error: status === "FAILED" ? "no face found" : null, outputs: status === "COMPLETED" ? [{ status, url: "https://cdn.test/v.mp4" }] : [] });
    }
    if (url === "https://cdn.test/v.mp4") return new Response("video");
    throw new Error(`Unexpected request: ${url}`);
  });
  return { calls, sent: () => calls.filter((c) => /\/models\/[^/]+$/.test(c.url)).length };
}

async function studio() {
  const t = convexTest(schema, modules);
  const output = await t.run((ctx) => ctx.storage.store(new Blob(["png"])));
  await t.mutation(internal.studio.addPortrait, { name: puppet("doug", "calm"), output });
  return t;
}
const newest = async (t: Awaited<ReturnType<typeof studio>>) => (await t.query(internal.studio.takes, {})).takes[0];

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("ASSEMBLYAI_API_KEY", "aai-secret");
  vi.stubEnv("HEDRA_API_KEY", "hedra-secret");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("the studio", () => {
  test("speaks a line, films it once and keeps the word times", async () => {
    const { calls, sent } = fakeServices();
    const t = await studio();
    await t.mutation(internal.studio.record, { keys: [KEY], film: true });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const take = await newest(t);
    expect(take).toMatchObject({ status: "done", audioMs: 1000, costUsd: 0.2, jobId: "job_1", words: [{ word: "As", start: 10, end: 90 }] });
    expect(take.outputUrl).toBeTruthy();
    expect(sent()).toBe(1);
    expect(calls.find((c) => c.url.startsWith("https://cdn.test"))!.auth).toBeNull();
    await expect(t.action(internal.studio.film, { takeId: take._id })).rejects.toThrow("already done");
  });

  test("a screen test films any face, voice and direction, and still counts towards the limit", async () => {
    const { sent } = fakeServices();
    const t = await studio();
    const audio = await t.run((ctx) => ctx.storage.store(new Blob(["wav"])));
    await t.mutation(internal.studio.screenTest, { name: "doug-calm", portrait: "doug-puppet", direction: "Relaxed.", audio, filmMs: 4000 });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await newest(t)).toMatchObject({ kind: "test", status: "done", costUsd: 0.2, readyAt: Date.parse("2026-12-27T10:00:00Z") });
    expect(sent()).toBe(1);
  });

  test("only speaks unless it's told to film", async () => {
    const { sent } = fakeServices();
    const t = await studio();
    await t.mutation(internal.studio.record, { keys: [KEY] });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await newest(t)).toMatchObject({ status: "spoken" });
    expect(sent()).toBe(0);
  });

  test("never goes over the spending limit", async () => {
    const { sent } = fakeServices({ cost: SPEND_LIMIT_USD * 0.4 });
    const t = await studio();
    await t.mutation(internal.studio.record, { keys: [KEY, KEY, KEY, KEY], film: true });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const { takes, spentUsd } = await t.query(internal.studio.takes, {});
    expect(sent()).toBe(2);
    expect(spentUsd).toBeLessThanOrEqual(SPEND_LIMIT_USD);
    expect(takes.filter((x) => x.status === "failed" && x.error?.startsWith("Over the limit"))).toHaveLength(2);
  });

  test("a failed job is reported and not sent again", async () => {
    const { sent } = fakeServices({ jobs: ["FAILED"] });
    const t = await studio();
    await t.mutation(internal.studio.record, { keys: [KEY], film: true });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const take = await newest(t);
    expect(take.status).toBe("failed");
    expect(take.error).toContain("no face found");
    expect(sent()).toBe(1);
  });

  test("waits when Hedra is busy, and still only pays once", async () => {
    const { calls, sent } = fakeServices({ busy: 3 });
    const t = await studio();
    await t.mutation(internal.studio.record, { keys: [KEY], film: true });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await newest(t)).toMatchObject({ status: "done", costUsd: 0.2 });
    expect(calls.filter((c) => c.url.endsWith("/estimate"))).toHaveLength(1);
    expect(sent()).toBe(1);
  });

  test("a film that was ordered but never collected can be picked up without paying again", async () => {
    const { sent } = fakeServices();
    const t = await studio();
    await t.mutation(internal.studio.record, { keys: [KEY], film: true });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const { _id } = await newest(t);
    await t.run((ctx) => ctx.db.patch("takes", _id, { status: "failed", error: "Hedra 429", output: undefined }));
    expect(await t.mutation(internal.studio.resume, {})).toBe(1);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    const take = await newest(t);
    expect(take).toMatchObject({ status: "done", costUsd: 0.2 });
    expect(take.error).toBeUndefined();
    expect(sent()).toBe(1);
    expect(await t.mutation(internal.studio.resume, {})).toBe(0);
  });

  test("a missing key says how to add it", async () => {
    fakeServices();
    vi.stubEnv("ASSEMBLYAI_API_KEY", "");
    const t = await studio();
    await t.mutation(internal.studio.record, { keys: [KEY] });
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect((await newest(t)).error).toContain("npx convex env set ASSEMBLYAI_API_KEY");
  });

  test("every line has a voice, and only caught liars get the caught puppet", () => {
    for (const round of ROUNDS) {
      for (const claim of round.claims) {
        expect(CASTING[claim.character].voice).toMatch(/^aai-/);
        expect(spokenLine(lineKey(round.id, claim.character, "line")).portrait).toBe(puppet(claim.character, "calm"));
        expect(spokenLine(lineKey(round.id, claim.character, "quip")).portrait).toBe(puppet(claim.character, claim.isTrue ? "calm" : "caught"));
      }
    }
  });

  test("the WAV header matches the samples", async () => {
    const wav = new DataView(await toWav(new Uint8Array(480)).arrayBuffer());
    expect([wav.byteLength, wav.getUint32(24, true), wav.getUint32(40, true)]).toEqual([524, 24_000, 480]);
  });
});
