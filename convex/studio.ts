// Makes the talking clips: AssemblyAI speaks a line and times each word, then Hedra makes
// the suspect's portrait say it. Everything here is internal, so only someone with access
// to the deployment can run it (`npx convex run studio:...`) and visitors can't spend money.
import { ConvexError, v } from "convex/values";
import { wavFrom } from "../shared/wav";
import { internal } from "./_generated/api";
import type { Id } from "./_generated/dataModel";
import { env, internalAction, internalMutation, internalQuery, type ActionCtx } from "./_generated/server";
import { CASTING, spokenLine } from "./content/cast";

/** Hedra jobs are refused once their prices would add up to more than this. */
export const SPEND_LIMIT_USD = 19;
/** The part of it that players' own films may use. */
export const PLAYER_LIMIT_USD = 10.5;
/** How much of that is kept for people who come through the judges' link. */
export const SET_ASIDE_USD = 5.5;
const CHECK_EVERY_MS = 5_000;
/** The quickest films take about fifteen seconds, so there's no point asking sooner. */
const FIRST_CHECK_MS = 12_000;
/** Far enough apart to stay under Hedra's limit when a whole set of lines is filmed. */
const BETWEEN_FILMS_MS = 9_000;
const GIVE_UP_AFTER = 180;
const SAMPLE_RATE = 24_000;
const DEFAULT_MODEL = "hedra-avatar";

const wordTimes = v.array(v.object({ word: v.string(), start: v.number(), end: v.number() }));

function secret(name: "ASSEMBLYAI_API_KEY" | "HEDRA_API_KEY") {
  const value = env[name];
  if (!value) throw new ConvexError(`Add ${name} first: npx convex env set ${name}`);
  return value;
}

/** Hedra allows 60 requests a minute. A request it turned away did nothing, so it's safe to send again. */
async function hedra<T>(path: string, init: RequestInit = {}, triesLeft = 6): Promise<T> {
  const response = await fetch(`https://api.hedra.com/v3${path}`, {
    ...init,
    headers: { ...init.headers, Authorization: `Key ${secret("HEDRA_API_KEY")}` },
  });
  if (response.status === 429 && triesLeft > 0) {
    const { error } = (await response.json().catch(() => ({}))) as { error?: { retry_after?: number } };
    const seconds = Math.min(60, error?.retry_after ?? 10) + Math.random() * 10;
    await new Promise((resolve) => setTimeout(resolve, seconds * 1000));
    return await hedra(path, init, triesLeft - 1);
  }
  if (!response.ok) throw new Error(`Hedra ${response.status}: ${(await response.text()).slice(0, 400)}`);
  return (await response.json()) as T;
}
const json = (body: unknown): RequestInit => ({
  method: "POST",
  headers: { "Content-Type": "application/json" },
  body: JSON.stringify(body),
});

export const toWav = (samples: Uint8Array<ArrayBuffer>) => new Blob([wavFrom(samples, SAMPLE_RATE)], { type: "audio/wav" });

export async function speak(text: string, voice: string) {
  const response = await fetch("https://tts.us.assemblyai.com/v1/speech/events", {
    method: "POST",
    headers: { Authorization: secret("ASSEMBLYAI_API_KEY"), "Content-Type": "application/json" },
    body: JSON.stringify({ text, voice_id: voice, language: "english", sample_rate: SAMPLE_RATE, word_boundaries: true }),
  });
  if (!response.ok) throw new Error(`AssemblyAI ${response.status}: ${(await response.text()).slice(0, 400)}`);

  const chunks: string[] = [];
  let words: { word: string; start: number; end: number }[] = [];
  for (const line of (await response.text()).split("\n")) {
    if (!line.startsWith("data:")) continue;
    const event = JSON.parse(line.slice(5));
    if (event.type === "Audio") chunks.push(atob(event.audio));
    if (event.type === "Error") throw new Error(`AssemblyAI: ${JSON.stringify(event).slice(0, 400)}`);
    if (event.type === "WordBoundaries") {
      words = event.words.map((w: { word: string; start: number; end: number }) => ({ word: w.word, start: w.start, end: w.end }));
    }
  }
  const samples = Uint8Array.from(chunks.join(""), (c) => c.charCodeAt(0));
  if (samples.length === 0) throw new Error("AssemblyAI sent no audio.");
  return { wav: toWav(samples), words, ms: Math.round((samples.length / 2 / SAMPLE_RATE) * 1000) };
}

async function upload(blob: Blob, filename: string) {
  const form = new FormData();
  form.append("file", blob, filename);
  const { url } = await hedra<{ url: string }>("/files", { method: "POST", body: form });
  return { source: "url", url };
}

const when = (time?: string | null) => (time ? Date.parse(time) || undefined : undefined);

/** Asks for the price, sets the money aside, then sends the job. A job is never sent twice. */
async function submit(ctx: ActionCtx, takeId: Id<"takes">, model: string, input: Record<string, unknown>) {
  const { cost } = await hedra<{ cost: number }>(`/models/${model}/estimate`, json({ input }));
  await ctx.runMutation(internal.studio.reserve, { takeId, costUsd: cost });
  const job = await hedra<{ job_id: string; estimated_completion_at?: string | null }>(`/models/${model}`, json({ input }));
  await ctx.runMutation(internal.studio.save, { takeId, fields: { jobId: job.job_id, sentAt: Date.now(), readyAt: when(job.estimated_completion_at) } });
  await ctx.scheduler.runAfter(FIRST_CHECK_MS, internal.studio.check, { takeId, tries: 1 });
}

async function orFail(ctx: ActionCtx, takeId: Id<"takes">, work: () => Promise<void>) {
  try {
    await work();
  } catch (e) {
    const error = e instanceof ConvexError ? String(e.data) : (e as Error).message;
    await ctx.runMutation(internal.studio.save, { takeId, fields: { status: "failed", error } });
  }
}

/** `npx convex run studio:record '{"keys":["dog-names/doug/line"]}'` speaks lines, and films them if asked. */
export const record = internalMutation({
  args: { keys: v.array(v.string()), film: v.optional(v.boolean()), voice: v.optional(v.string()), model: v.optional(v.string()) },
  handler: async (ctx, { keys, film = false, voice, model = DEFAULT_MODEL }) => {
    for (const [i, key] of keys.entries()) {
      const { character } = spokenLine(key);
      const takeId = await ctx.db.insert("takes", { kind: "clip", key, status: "queued", voice: voice ?? CASTING[character].voice, model });
      await ctx.scheduler.runAfter(film ? i * BETWEEN_FILMS_MS : 0, internal.studio.speakLine, { takeId, film });
    }
    return keys.length;
  },
});

export const speakLine = internalAction({
  args: { takeId: v.id("takes"), film: v.boolean() },
  handler: async (ctx, { takeId, film }) => {
    await orFail(ctx, takeId, async () => {
      const take = await ctx.runQuery(internal.studio.take, { takeId });
      const { wav, words, ms } = await speak(spokenLine(take.key).text, take.voice!);
      const audio = await ctx.storage.store(wav);
      await ctx.runMutation(internal.studio.save, { takeId, fields: { status: "spoken", audio, audioMs: ms, words } });
      if (film) await ctx.scheduler.runAfter(0, internal.studio.film, { takeId });
    });
  },
});

/** Reads any line out in one of the game's voices, for the trailer. Nothing is kept or filmed. */
export const say = internalAction({
  args: { text: v.string(), voice: v.string() },
  handler: async (_ctx, { text, voice }) => {
    const { wav, words, ms } = await speak(text, voice);
    let bytes = "";
    for (const byte of new Uint8Array(await wav.arrayBuffer())) bytes += String.fromCharCode(byte);
    return { wav: btoa(bytes), words, ms };
  },
});

/** Films a take whose voice is ready: Hedra makes the portrait say it, acting as directed. */
export const film = internalAction({
  args: { takeId: v.id("takes") },
  handler: async (ctx, { takeId }) => {
    const take = await ctx.runQuery(internal.studio.take, { takeId });
    if (take.status !== "spoken") throw new ConvexError(`This take is already ${take.status}.`);
    await orFail(ctx, takeId, async () => {
      const { portrait, direction } = take.portrait && take.direction ? { portrait: take.portrait, direction: take.direction } : spokenLine(take.key);
      const model = take.model ?? DEFAULT_MODEL;
      const image = await ctx.runQuery(internal.studio.portrait, { name: portrait });
      const [picture, voice] = await Promise.all([ctx.storage.get(image), ctx.storage.get(take.audio!)]);
      const [start_image, audio] = await Promise.all([upload(picture!, "portrait.png"), upload(voice!, "line.wav")]);
      await submit(ctx, takeId, model, {
        prompt: direction,
        ...(model === DEFAULT_MODEL ? { aspect_ratio: "3:4", resolution: "540p", ...(take.filmMs && { duration_ms: take.filmMs }) } : { aspect_ratio: "1:1", resolution: "720p" }),
        start_image,
        audio,
      });
    });
  },
});

/** Tries a face, a voice and a direction together, to look at before anything else is filmed. */
export const screenTest = internalMutation({
  args: { name: v.string(), portrait: v.string(), direction: v.string(), audio: v.id("_storage"), filmMs: v.optional(v.number()), model: v.optional(v.string()) },
  handler: async (ctx, { name, ...test }) => {
    const takeId = await ctx.db.insert("takes", { kind: "test", key: `test/${name}`, status: "spoken", ...test });
    await ctx.scheduler.runAfter(0, internal.studio.film, { takeId });
    return takeId;
  },
});

/** Draws a new portrait with an image model on Hedra, starting from one we already have if told to. */
export const paint = internalAction({
  args: { name: v.string(), prompt: v.string(), from: v.optional(v.string()), model: v.optional(v.string()) },
  handler: async (ctx, { name, prompt, from, model = "nano-banana-2.1" }) => {
    const takeId = await ctx.runMutation(internal.studio.addPortrait, { name, model });
    await orFail(ctx, takeId, async () => {
      const original = from ? await ctx.storage.get(await ctx.runQuery(internal.studio.portrait, { name: from })) : null;
      const images = original ? { images: [await upload(original, "portrait.png")] } : {};
      await submit(ctx, takeId, model, { prompt, aspect_ratio: "3:4", resolution: "1K", ...images });
    });
  },
});

/** Keeps a finished file. Films are made smaller first, and kept as they are if that goes wrong. */
async function keepOutput(ctx: ActionCtx, url: string, isFilm: boolean): Promise<Id<"_storage">> {
  if (isFilm) {
    try {
      return await ctx.runAction(internal.shrink.keep, { url });
    } catch (e) {
      console.error(`Couldn't shrink a film: ${(e as Error).message}`);
    }
  }
  // A signed link on another host: the key must not go with it.
  const file = await fetch(url);
  if (!file.ok) throw new Error(`Download failed: ${file.status}`);
  return await ctx.storage.store(await file.blob());
}

export const check = internalAction({
  args: { takeId: v.id("takes"), tries: v.number() },
  handler: async (ctx, { takeId, tries }) => {
    await orFail(ctx, takeId, async () => {
      const take = await ctx.runQuery(internal.studio.take, { takeId });
      const now = await hedra<{ status: string; estimated_completion_at?: string | null }>(`/jobs/${take.jobId}/status`);
      if (now.status !== "COMPLETED" && now.status !== "FAILED") {
        if (tries >= GIVE_UP_AFTER) throw new Error(`Still not ready. Look at job ${take.jobId} before paying for another.`);
        const readyAt = when(now.estimated_completion_at);
        if (readyAt && readyAt !== take.readyAt) await ctx.runMutation(internal.studio.save, { takeId, fields: { readyAt } });
        await ctx.scheduler.runAfter(CHECK_EVERY_MS, internal.studio.check, { takeId, tries: tries + 1 });
        return;
      }
      const job = await hedra<{ status: string; error?: unknown; outputs?: { status: string; url?: string; error?: unknown }[] }>(`/jobs/${take.jobId}`);
      const output = job.outputs?.[0];
      if (job.status === "FAILED" || output?.status === "FAILED") {
        throw new Error(`Hedra couldn't make it: ${JSON.stringify(job.error ?? output?.error).slice(0, 400)}`);
      }
      if (!output?.url) throw new Error("Hedra finished without a file.");
      // A player can delete their statement while it's being filmed.
      if (take.kind === "player" && !take.audio) return;
      const saved = await keepOutput(ctx, output.url, take.kind !== "portrait");
      await ctx.runMutation(internal.studio.save, { takeId, fields: { status: "done", output: saved, doneAt: Date.now() } });
    });
  },
});

/** Picks up films that were ordered but never collected. It never orders, so it never pays. */
export const resume = internalMutation({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("takes").order("desc").take(300);
    const lost = all.filter((t) => t.status === "failed" && t.jobId && !t.output);
    for (const [i, take] of lost.entries()) {
      await ctx.db.patch("takes", take._id, { status: "filming", error: undefined });
      await ctx.scheduler.runAfter(i * 2_000, internal.studio.check, { takeId: take._id, tries: 1 });
    }
    return lost.length;
  },
});

export const balance = internalAction({
  args: {},
  handler: async () => {
    const { balance, currency } = await hedra<{ balance: number; currency: string }>("/balance");
    return { balance, currency };
  },
});

export const reserve = internalMutation({
  args: { takeId: v.id("takes"), costUsd: v.number() },
  handler: async (ctx, { takeId, costUsd }) => {
    const take = (await ctx.db.get("takes", takeId))!;
    if (take.costUsd !== undefined) throw new ConvexError("This take has already been paid for.");
    // Failed jobs still count: better to stop early than to overspend.
    const all = await ctx.db.query("takes").take(1000);
    const spent = all.reduce((sum, t) => sum + (t.costUsd ?? 0), 0);
    const onPlayers = all.reduce((sum, t) => sum + (t.kind === "player" ? (t.costUsd ?? 0) : 0), 0);
    const onPublic = all.reduce((sum, t) => sum + (t.kind === "player" && !t.reserved ? (t.costUsd ?? 0) : 0), 0);
    const overPublic = !take.reserved && onPublic + costUsd > PLAYER_LIMIT_USD - SET_ASIDE_USD;
    if (take.kind === "player" && (overPublic || onPlayers + costUsd > PLAYER_LIMIT_USD)) throw new ConvexError("The film budget is used up.");
    if (spent + costUsd > SPEND_LIMIT_USD) {
      throw new ConvexError(`Over the limit: $${spent.toFixed(2)} used, this needs $${costUsd.toFixed(2)}, the limit is $${SPEND_LIMIT_USD}.`);
    }
    await ctx.db.patch("takes", takeId, { costUsd, status: "filming" });
  },
});

export const save = internalMutation({
  args: {
    takeId: v.id("takes"),
    fields: v.object({
      status: v.optional(v.union(v.literal("spoken"), v.literal("done"), v.literal("failed"))),
      audio: v.optional(v.id("_storage")),
      audioMs: v.optional(v.number()),
      words: v.optional(wordTimes),
      jobId: v.optional(v.string()),
      sentAt: v.optional(v.number()),
      readyAt: v.optional(v.number()),
      doneAt: v.optional(v.number()),
      output: v.optional(v.id("_storage")),
      error: v.optional(v.string()),
    }),
  },
  handler: async (ctx, { takeId, fields }) => {
    await ctx.db.patch("takes", takeId, fields);
  },
});

export const addPortrait = internalMutation({
  args: { name: v.string(), model: v.optional(v.string()), output: v.optional(v.id("_storage")) },
  handler: async (ctx, { name, model, output }) =>
    await ctx.db.insert("takes", { kind: "portrait", key: name, model, output, status: output ? "done" : "queued" }),
});

export const uploadUrl = internalMutation({ args: {}, handler: async (ctx) => await ctx.storage.generateUploadUrl() });

export const take = internalQuery({
  args: { takeId: v.id("takes") },
  handler: async (ctx, { takeId }) => (await ctx.db.get("takes", takeId))!,
});

/** The newest finished portrait with this name. */
export const portrait = internalQuery({
  args: { name: v.string() },
  handler: async (ctx, { name }) => {
    const all = await ctx.db.query("takes").withIndex("by_key", (q) => q.eq("key", name)).order("desc").take(50);
    const ready = all.find((t) => t.status === "done" && t.output);
    if (!ready) throw new ConvexError(`Upload the portrait "${name}" first.`);
    return ready.output!;
  },
});

/** Everything made so far, newest first, with links for scripts/save-clips.mjs to download. */
export const takes = internalQuery({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("takes").order("desc").take(300);
    const spentUsd = all.reduce((sum, t) => sum + (t.costUsd ?? 0), 0);
    return {
      spentUsd,
      limitUsd: SPEND_LIMIT_USD,
      takes: await Promise.all(
        all.map(async (t) => ({
          ...t,
          audioUrl: t.audio ? await ctx.storage.getUrl(t.audio) : null,
          outputUrl: t.output ? await ctx.storage.getUrl(t.output) : null,
        })),
      ),
    };
  },
});
