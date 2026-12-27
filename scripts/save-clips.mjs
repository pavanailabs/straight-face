// Takes the newest recording of every line out of the studio, shrinks it for phones and adds
// it to the game: node scripts/save-clips.mjs [--deployment name]
// A line that was filmed gets its film. Otherwise the drawn suspect speaks in that voice.
import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const out = "public/clips";
const { takes } = JSON.parse(execFileSync("npx", ["convex", "run", "studio:takes", ...process.argv.slice(2)], { encoding: "utf8", maxBuffer: 64e6 }));
const newest = new Map();
for (const take of takes) {
  const best = newest.get(take.key);
  if (take.kind === "clip" && take.audioUrl && (!best || (take.outputUrl && !best.outputUrl))) newest.set(take.key, take);
}

mkdirSync(out, { recursive: true });
const temp = mkdtempSync(join(tmpdir(), "clips-"));
const download = async (url) => Buffer.from(await (await fetch(url)).arrayBuffer());
const clips = {};
async function add([key, take]) {
  const [video, audio] = await Promise.all([take.outputUrl && download(take.outputUrl), download(take.audioUrl)]);
  // The name says nothing about who is lying.
  const file = createHash("sha256").update(video ?? audio).digest("hex").slice(0, 12);
  const [mp4, wav] = [join(temp, `${file}.mp4`), join(temp, `${file}.wav`)];
  if (video) writeFileSync(mp4, video);
  writeFileSync(wav, audio);
  const ffmpeg = (...args) => run("ffmpeg", ["-v", "error", "-y", ...args]);
  // The studio has already made the films small. The game plays the sound itself, so they're silent.
  const picture = video?.length < 1_500_000 ? ["-c:v", "copy"] : ["-c:v", "libx264", "-crf", "26", "-preset", "slow", "-pix_fmt", "yuv420p"];
  await Promise.all([
    video && ffmpeg("-i", mp4, "-an", ...picture, "-movflags", "+faststart", `${out}/${file}.mp4`),
    ffmpeg("-i", wav, "-c:a", "libmp3lame", "-b:a", "64k", `${out}/${file}.mp3`),
  ]);
  clips[key] = { file, film: Boolean(video), ms: take.audioMs, words: (take.words ?? []).map((w) => [w.start, w.end]) };
}
// A few at a time, so the computer stays usable.
const queue = [...newest];
await Promise.all(Array.from({ length: 6 }, async () => {
  for (let next = queue.shift(); next; next = queue.shift()) await add(next);
}));
rmSync(temp, { recursive: true });

const used = new Set(Object.values(clips).flatMap(({ file, film }) => (film ? [`${file}.mp4`, `${file}.mp3`] : [`${file}.mp3`])));
for (const file of readdirSync(out)) if (/^[0-9a-f]{12}\.mp[34]$/.test(file) && !used.has(file)) rmSync(join(out, file));

const source = readFileSync("convex/content/clips.ts", "utf8");
const lines = Object.entries(clips).sort(([a], [b]) => a.localeCompare(b)).map(([key, clip]) => `  ${JSON.stringify(key)}: ${JSON.stringify(clip)},\n`);
writeFileSync("convex/content/clips.ts", source.replace(/(CLIPS: Record<string, Clip> = )\{[\s\S]*\};/, `$1{\n${lines.join("")}};`));
console.log(`${lines.length} lines have clips, ${Object.values(clips).filter((c) => c.film).length} of them filmed`);
