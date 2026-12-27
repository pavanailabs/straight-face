// "Take the stand": a player says a claim out loud, true or not, and friends with the link
// vote on it. AssemblyAI writes down exactly how it was said, hesitations included.
import { ConvexError, v } from "convex/values";
import { directionFor, startingFace } from "../shared/acting";
import { sentenceFor } from "../shared/claims";
import { LYING_FROM, readTells, type HeardWord } from "../shared/tells";
import { internal } from "./_generated/api";
import type { Doc, Id } from "./_generated/dataModel";
import { action, env, internalAction, internalMutation, internalQuery, mutation, query, type MutationCtx, type QueryCtx } from "./_generated/server";
import { CASTING, REACTIONS, puppet, reactionKey, spokenLine } from "./content/cast";
import { CLIPS } from "./content/clips";
import { countOf } from "./content/records";
import { limits } from "./limits";
import { character } from "./schema";
import { PLAYER_LIMIT_USD, SET_ASIDE_USD, speak } from "./studio";

/** Ten seconds of 16 kHz mono sound, and a little room for the header. */
export const MAX_BYTES = 340_000;
const MAX_VERDICTS = 200;
const SLUG_LETTERS = "abcdefghjkmnpqrstuvwxyz23456789";
const KEEP_MS = 3 * 24 * 60 * 60 * 1000;
const topic = v.union(v.literal("dogs"), v.literal("restaurants"), v.literal("trees"));

function fail(message: string): never {
  throw new ConvexError(message);
}
function checkToken(token: string) {
  if (token.length < 16 || token.length > 64) fail("Refresh the page and try again.");
}
const cleanName = (name: string) => name.replace(/\s+/g, " ").trim().slice(0, 16).trim() || "Someone";

async function bySlug(ctx: QueryCtx, slug: string) {
  return await ctx.db.query("statements").withIndex("by_slug", (q) => q.eq("slug", slug)).unique();
}
async function verdictsOn(ctx: QueryCtx, statementId: Id<"statements">) {
  return await ctx.db.query("verdicts").withIndex("by_statement_token", (q) => q.eq("statementId", statementId)).take(MAX_VERDICTS);
}

/** Hedra promises two minutes to be safe, but our first 21 films took 16 to 41 seconds. */
const USUAL_FILM_MS = 40_000;
/** About what one ten-second film costs. The exact price is checked again before it's ordered. */
const FILM_COST_USD = 0.25;
async function spentOnFilms(ctx: QueryCtx) {
  const films = await ctx.db.query("takes").withIndex("by_key", (q) => q.gte("key", "player/").lt("key", "player0")).take(500);
  const total = (some: Doc<"takes">[]) => some.reduce((sum, film) => sum + (film.costUsd ?? 0), 0);
  return { all: total(films), byPublic: total(films.filter((film) => !film.reserved)) };
}

/** Whether a statement made now would be filmed, so nobody is promised a film they won't get. */
const isFilming = async (ctx: QueryCtx, reserved: boolean) => (await canAfford(ctx, reserved)) && (await limits.check(ctx, dailyLimit(reserved))).ok;
const dailyLimit = (reserved: boolean) => (reserved ? "filmForJudges" : "film");
async function canAfford(ctx: QueryCtx, reserved: boolean) {
  if (env.PLAYER_FILMS !== "on" || !env.HEDRA_API_KEY) return false;
  const { all, byPublic } = await spentOnFilms(ctx);
  return all + FILM_COST_USD <= PLAYER_LIMIT_USD && (reserved || byPublic + FILM_COST_USD <= PLAYER_LIMIT_USD - SET_ASIDE_USD);
}

async function allow(ctx: MutationCtx, token: string) {
  checkToken(token);
  const mine = await limits.limit(ctx, "takeStandPerBrowser", { key: token });
  const all = mine.ok ? await limits.limit(ctx, "takeStand") : mine;
  if (!all.ok) fail("The court needs a break. Try again in a few minutes.");
}

const details = {
  token: v.string(),
  name: v.string(),
  character,
  claim: v.object({ topic, a: v.string(), b: v.string() }),
  roomCode: v.optional(v.string()),
  reserved: v.optional(v.boolean()),
};

const isWav = (audio: ArrayBuffer) => {
  const start = String.fromCharCode(...new Uint8Array(audio.slice(0, 12)));
  return start.startsWith("RIFF") && start.endsWith("WAVE");
};

/**
 * Takes the stand with a recording, or lets the suspect read the claim out when there isn't
 * one. The sound comes through here, not an upload link, so its size is checked before it's kept.
 */
export const testify = action({
  args: { ...details, audio: v.optional(v.bytes()) },
  returns: v.string(),
  handler: async (ctx, { audio, ...rest }): Promise<string> => {
    if (audio && (audio.byteLength > MAX_BYTES || !isWav(audio))) fail("That recording won't work. Keep it under ten seconds.");
    const { statementId, slug } = await ctx.runMutation(internal.stand.swearIn, { ...rest, typed: !audio });
    if (audio) {
      const file = await ctx.storage.store(new Blob([audio], { type: "audio/wav" }));
      await ctx.runMutation(internal.stand.attach, { statementId, audio: file });
    }
    return slug;
  },
});

export const swearIn = internalMutation({
  args: { ...details, typed: v.boolean() },
  handler: async (ctx, { token, name, character, claim, roomCode, reserved, typed }) => {
    const a = claim.a.trim();
    const b = claim.b.trim();
    const [countA, countB] = [countOf(claim.topic, a), countOf(claim.topic, b)];
    if (countA === null || countB === null) fail(`The city has no record of “${countA === null ? a : b}”.`);
    if (countA === countB) fail("Those two are exactly equal. Pick another pair.");
    await allow(ctx, token);
    const room = roomCode ? await ctx.db.query("rooms").withIndex("by_code", (q) => q.eq("code", roomCode)).unique() : null;
    const slug = Array.from({ length: 14 }, () => SLUG_LETTERS[Math.floor(Math.random() * SLUG_LETTERS.length)]).join("");
    const statementId = await ctx.db.insert("statements", {
      slug,
      token,
      name: cleanName(name),
      character,
      claim: { topic: claim.topic, a, b },
      isTrue: countA > countB,
      counts: [countA, countB],
      typed,
      reserved: reserved || undefined,
      status: "listening",
      roomCode: room?.code,
    });
    if (typed) await ctx.scheduler.runAfter(0, internal.stand.readOut, { statementId });
    return { statementId, slug };
  },
});

export const attach = internalMutation({
  args: { statementId: v.id("statements"), audio: v.id("_storage") },
  handler: async (ctx, { statementId, audio }) => {
    await ctx.db.patch("statements", statementId, { audio });
    await ctx.scheduler.runAfter(0, internal.stand.listen, { statementId });
  },
});

/** Asks AssemblyAI for every word of a recording with its time. The two names help it spell them. */
export async function transcribe(sound: ArrayBuffer, names: string[]) {
  if (!env.ASSEMBLYAI_API_KEY) throw new Error("ASSEMBLYAI_API_KEY is not set");
  const form = new FormData();
  const config = {
    timestamps: true,
    // The hesitations are the whole point.
    prompt: "Transcribe word for word. Keep every um, uh, er, stutter, repeated word and false start exactly as spoken.",
    keyterms_prompt: names,
  };
  form.append("config", new Blob([JSON.stringify(config)], { type: "application/json" }));
  form.append("audio", new Blob([sound], { type: "audio/wav" }), "statement.wav");
  const response = await fetch("https://sync.assemblyai.com/v1/transcribe", {
    method: "POST",
    headers: { Authorization: env.ASSEMBLYAI_API_KEY, "X-AAI-Model": "universal-3-6-pro" },
    body: form,
    // Better to say it failed than to leave the player waiting.
    signal: AbortSignal.timeout(25_000),
  });
  if (!response.ok) throw new Error(`AssemblyAI ${response.status}: ${(await response.text()).slice(0, 300)}`);
  const heard = (await response.json()) as { words?: { text: string; start: number; end: number }[]; audio_duration_ms: number };
  return { words: (heard.words ?? []).map(({ text, start, end }) => ({ text, start, end })), audioMs: heard.audio_duration_ms };
}

/** Sends the recording to AssemblyAI and saves every word with its time. */
export const listen = internalAction({
  args: { statementId: v.id("statements") },
  handler: async (ctx, { statementId }) => {
    try {
      const statement = await ctx.runQuery(internal.stand.get, { statementId });
      const sound = await ctx.storage.get(statement.audio!);
      const { words, audioMs } = await transcribe(await sound!.arrayBuffer(), [statement.claim.a, statement.claim.b]);
      if (words.length < 3) {
        await ctx.runMutation(internal.stand.finish, { statementId, problem: "We couldn't hear a full sentence. Get closer to the microphone and try again." });
        return;
      }
      await ctx.runMutation(internal.stand.finish, { statementId, words, audioMs });
    } catch (e) {
      console.error((e as Error).message);
      await ctx.runMutation(internal.stand.finish, { statementId, problem: "The court stenographer is away. Try again in a minute." });
    }
  },
});

/** No microphone: the suspect reads the claim out in their own AssemblyAI voice. */
export const readOut = internalAction({
  args: { statementId: v.id("statements") },
  handler: async (ctx, { statementId }) => {
    try {
      const { claim, character } = await ctx.runQuery(internal.stand.get, { statementId });
      const { wav, words, ms } = await speak(sentenceFor(claim), CASTING[character].voice);
      const audio = await ctx.storage.store(wav);
      await ctx.runMutation(internal.stand.finish, { statementId, audio, audioMs: ms, words: words.map((w) => ({ text: w.word, start: w.start, end: w.end })) });
    } catch (e) {
      console.error((e as Error).message);
      await ctx.runMutation(internal.stand.finish, { statementId, problem: "The suspect has lost their voice. Try again in a minute." });
    }
  },
});

export const get = internalQuery({
  args: { statementId: v.id("statements") },
  handler: async (ctx, { statementId }) => (await ctx.db.get("statements", statementId))!,
});

export const finish = internalMutation({
  args: {
    statementId: v.id("statements"),
    problem: v.optional(v.string()),
    audio: v.optional(v.id("_storage")),
    audioMs: v.optional(v.number()),
    words: v.optional(v.array(v.object({ text: v.string(), start: v.number(), end: v.number() }))),
  },
  handler: async (ctx, { statementId, problem, ...heard }) => {
    const statement = await ctx.db.get("statements", statementId);
    // The player may have deleted it while we were listening.
    if (!statement) {
      if (heard.audio) await ctx.storage.delete(heard.audio);
      return;
    }
    if (problem || !heard.words) {
      await ctx.db.patch("statements", statementId, { status: "failed", problem });
      return;
    }
    const { wobble } = readTells(heard.words, [statement.claim.a, statement.claim.b]);
    const audio = heard.audio ?? statement.audio;
    const film = audio && heard.words.length > 0 ? await startFilm(ctx, statement, audio, heard.words, heard.audioMs ?? 0) : undefined;
    await ctx.db.patch("statements", statementId, { ...heard, wobble, film, status: "ready" });
    // The detector only gets to judge real people.
    if (!statement.typed) await score(ctx, "detector", wobble >= LYING_FROM === !statement.isTrue);
  },
});

async function score(ctx: MutationCtx, who: "people" | "detector", right: boolean) {
  const row = await ctx.db.query("record").first();
  const now = row ?? { people: 0, peopleRight: 0, detector: 0, detectorRight: 0 };
  const change = who === "people" ? { people: now.people + 1, peopleRight: now.peopleRight + Number(right) } : { detector: now.detector + 1, detectorRight: now.detectorRight + Number(right) };
  if (row) await ctx.db.patch("record", row._id, change);
  else await ctx.db.insert("record", { people: 0, peopleRight: 0, detector: 0, detectorRight: 0, ...change });
}

export const judge = mutation({
  args: { slug: v.string(), token: v.string(), name: v.string(), believes: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { slug, token, name, believes }) => {
    checkToken(token);
    const statement = (await bySlug(ctx, slug)) ?? fail("This statement has been deleted.");
    if (statement.status !== "ready") fail("It isn't ready yet.");
    if (statement.token === token) fail("You can't judge yourself.");
    const before = await ctx.db
      .query("verdicts")
      .withIndex("by_statement_token", (q) => q.eq("statementId", statement._id).eq("token", token))
      .unique();
    if (before) return null;
    if (!(await limits.limit(ctx, "judge")).ok) fail("Too many votes at once. Try again in a moment.");
    if ((await verdictsOn(ctx, statement._id)).length >= MAX_VERDICTS) fail("The jury is full.");
    await ctx.db.insert("verdicts", { statementId: statement._id, token, name: cleanName(name), believes });
    await score(ctx, "people", believes === statement.isTrue);
    return null;
  },
});

/**
 * Every statement gets a film while there's money for one. It's directed by how the claim was
 * said and never by the truth. Without a film, the drawing speaks instead.
 */
async function startFilm(ctx: MutationCtx, statement: Doc<"statements">, audio: Id<"_storage">, words: HeardWord[], audioMs: number) {
  const reserved = statement.reserved ?? false;
  if (!(await canAfford(ctx, reserved))) return undefined;
  const mine = await limits.limit(ctx, "filmPerBrowser", { key: statement.token });
  const all = mine.ok ? await limits.limit(ctx, dailyLimit(reserved)) : mine;
  if (!all.ok) return undefined;
  const reading = readTells(words, [statement.claim.a, statement.claim.b]);
  const takeId = await ctx.db.insert("takes", {
    kind: "player",
    reserved: statement.reserved,
    key: `player/${statement._id}`,
    status: "spoken",
    portrait: puppet(statement.character, startingFace(reading.wobble)),
    direction: directionFor(CASTING[statement.character].look, reading),
    filmMs: Math.min(audioMs, Math.round(words[words.length - 1].end) + 600),
    audio,
  });
  await ctx.scheduler.runAfter(0, internal.studio.film, { takeId });
  return takeId;
}

export const view = query({
  args: { slug: v.string(), token: v.string() },
  handler: async (ctx, { slug, token }) => {
    const statement = await bySlug(ctx, slug);
    if (!statement) return null;
    const verdicts = await verdictsOn(ctx, statement._id);
    const isMine = statement.token === token;
    const myVerdict = verdicts.find((x) => x.token === token)?.believes ?? null;
    const film = statement.film ? await ctx.db.get("takes", statement.film) : null;
    const open = isMine || myVerdict !== null;
    const record = open ? await ctx.db.query("record").first() : null;
    return {
      name: statement.name,
      character: statement.character,
      claim: statement.claim,
      typed: statement.typed,
      status: statement.status,
      problem: statement.problem ?? null,
      isMine,
      roomCode: statement.roomCode ?? null,
      audioUrl: statement.status === "ready" && statement.audio ? await ctx.storage.getUrl(statement.audio) : null,
      audioMs: statement.audioMs ?? 0,
      words: statement.words ?? [],
      film: film && {
        status: film.status === "done" ? ("done" as const) : film.status === "failed" ? ("failed" as const) : ("filming" as const),
        url: film.status === "done" && film.output ? await ctx.storage.getUrl(film.output) : null,
        readyAt: film.sentAt ? Math.min(film.readyAt ?? Infinity, film.sentAt + USUAL_FILM_MS) : null,
      },
      juryCount: verdicts.length,
      myVerdict,
      /** Only for people who have voted, and the person on the stand. */
      answer: open
        ? {
            isTrue: statement.isTrue,
            reaction: { line: REACTIONS[statement.character][statement.isTrue ? "honest" : "caught"], clip: CLIPS[reactionKey(statement.character, statement.isTrue)] ?? null },
            verdicts: verdicts.map((x) => ({ name: x.name, believes: x.believes, isMe: x.token === token })),
            record: record && { people: record.people, peopleRight: record.peopleRight, detector: record.detector, detectorRight: record.detectorRight },
          }
        : null,
    };
  },
});

/** Everyone from this room who has taken the stand. */
export const inRoom = query({
  args: { code: v.string(), token: v.string() },
  handler: async (ctx, { code, token }) => {
    const all = await ctx.db.query("statements").withIndex("by_room", (q) => q.eq("roomCode", code)).order("desc").take(24);
    return all
      .filter((s) => s.status === "ready")
      .map((s) => ({ slug: s.slug, name: s.name, character: s.character, isMine: s.token === token }));
  },
});

async function erase(ctx: MutationCtx, statement: Doc<"statements">) {
  for (const verdict of await verdictsOn(ctx, statement._id)) await ctx.db.delete("verdicts", verdict._id);
  if (statement.audio) await ctx.storage.delete(statement.audio);
  if (statement.film) {
    const film = await ctx.db.get("takes", statement.film);
    if (film?.output) await ctx.storage.delete(film.output);
    // What it cost still counts towards the limit.
    if (film) await ctx.db.patch("takes", film._id, { audio: undefined, output: undefined });
  }
  await ctx.db.delete("statements", statement._id);
}

export const remove = mutation({
  args: { slug: v.string(), token: v.string() },
  returns: v.null(),
  handler: async (ctx, { slug, token }) => {
    const statement = await bySlug(ctx, slug);
    if (!statement || statement.token !== token) fail("Only the person on the stand can do that.");
    await erase(ctx, statement);
    return null;
  },
});

/** Keeps one statement for good, such as the example on the home page. Run by hand, with its speaker's consent. */
export const keep = internalMutation({
  args: { slug: v.string(), keep: v.boolean() },
  returns: v.null(),
  handler: async (ctx, { slug, keep }) => {
    const statement = (await bySlug(ctx, slug)) ?? fail("There is no such statement.");
    await ctx.db.patch("statements", statement._id, { kept: keep || undefined });
    return null;
  },
});

/** A statement anyone can judge, for people who arrive alone. */
/** Corrects the speaker's name on a statement. Run by hand, when its speaker asks. */
export const rename = internalMutation({
  args: { slug: v.string(), name: v.string() },
  returns: v.null(),
  handler: async (ctx, { slug, name }) => {
    const statement = (await bySlug(ctx, slug)) ?? fail("There is no such statement.");
    await ctx.db.patch("statements", statement._id, { name: cleanName(name) });
    return null;
  },
});
export const example = query({
  args: {},
  returns: v.union(v.string(), v.null()),
  handler: async (ctx) => {
    const kept = await ctx.db.query("statements").withIndex("by_kept", (q) => q.eq("kept", true)).order("desc").first();
    return kept?.status === "ready" ? kept.slug : null;
  },
});

const FRONT_PAGE_LINE = "dog-names/doug/line";

/** What the front page needs: a film to open with, and whether new statements are being filmed. */
export const front = query({
  args: { reserved: v.optional(v.boolean()) },
  handler: async (ctx, { reserved = false }) => {
    const { character, text } = spokenLine(FRONT_PAGE_LINE);
    const clip = CLIPS[FRONT_PAGE_LINE];
    return {
      film: clip?.film ? { character, line: text, clip } : null,
      filming: await isFilming(ctx, reserved),
    };
  },
});

/** Voices are only kept for three days. */
export const sweep = internalMutation({
  args: {},
  returns: v.null(),
  handler: async (ctx) => {
    const old = await ctx.db
      .query("statements")
      .withIndex("by_kept", (q) => q.eq("kept", undefined).lt("_creationTime", Date.now() - KEEP_MS))
      .take(20);
    for (const statement of old) await erase(ctx, statement);
    return null;
  },
});
