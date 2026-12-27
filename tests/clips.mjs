// Checks the recorded lines in a real browser: sound (and video, for lines that were filmed)
// starts on time, a photograph bobs along with the voice, and nothing
// about the answer is downloaded before the vote. Needs clips, `npx convex dev` and `npm run dev`.
// Usage: node tests/clips.mjs [url] [folder for screenshots]
// Uses Google Chrome, because Playwright's own Chromium can't play MP4 files.
import { execFileSync } from "node:child_process";
import { chromium } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:5199/";
const shots = process.argv[3];
const source = execFileSync("node", ["--no-warnings", "--input-type=module-typescript", "-e", 'import { CLIPS } from "./convex/content/clips.ts"; console.log(JSON.stringify(CLIPS))'], { encoding: "utf8" });
const quips = Object.entries(JSON.parse(source)).filter(([key]) => key.endsWith("/quip")).map(([, clip]) => clip.file);
const filmed = Object.values(JSON.parse(source)).some((clip) => clip.film);
if (quips.length === 0) throw new Error("There are no clips to check.");

const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ viewport: { width: 390, height: 664 } });
page.setDefaultTimeout(15_000);
let failed = 0;
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) failed++;
};
const fetched = [];
page.on("request", (r) => r.url().includes("/clips/") && fetched.push(r.url().split("/").pop().split(".")[0]));
page.on("pageerror", (e) => check(false, e.message));
page.on("console", (m) => m.type() === "error" && check(false, m.text()));
// Notes every sound the game starts, and from where in the line.
await page.addInitScript(() => {
  window.sounds = [];
  window.opening = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (when, offset) {
    // The front page's own film is counted apart from the game.
    const sound = { offset, seconds: this.buffer.duration, state: this.context.state, from: performance.now() };
    (location.hash ? window.sounds : window.opening).push(sound);
    const stop = this.stop;
    this.stop = (...at) => ((sound.lasted ??= performance.now() - sound.from), stop.apply(this, at));
    return start.call(this, when, offset);
  };
});

/** How far the picture is from where the captions say it should be, in milliseconds. */
async function drift() {
  if (!filmed) {
    // A photographed suspect: the captions move, and the puppet bobs along with the sound.
    await page.waitForFunction(() => document.querySelectorAll(".stage .caption .said").length > 1);
    const poses = new Set();
    for (let i = 0; i < 20; i++) {
      poses.add(await page.locator(".stage .booth .puppet").evaluate((puppet) => puppet.getAttribute("style")));
      await page.waitForTimeout(50);
    }
    return { ms: 0, said: await page.locator(".caption .said").count(), muted: true, poses: poses.size };
  }
  await page.waitForFunction(() => document.querySelector(".stage video")?.currentTime > 0.6);
  return page.evaluate(() => {
    const video = document.querySelector(".stage video");
    const said = document.querySelectorAll(".caption .said").length;
    return { ms: video.currentTime * 1000, said, muted: video.muted };
  });
}

await page.goto(url);
await page.getByRole("button", { name: "Catch the liars" }).click();
const talk = await drift();
if (!filmed) check(talk.poses > 4, `the puppet bobs along with the voice (${talk.poses} positions in a second)`);
check(talk.said > 0 && talk.muted, filmed ? `the video plays with the captions (${Math.round(talk.ms)} ms in, ${talk.said} words said)` : `the captions move along with the voice (${talk.said} words said)`);
const sounds = await page.evaluate(() => window.sounds);
check(sounds.length === 1 && sounds[0].state === "running", `the voice starts once (${JSON.stringify(sounds)})`);
const opening = await page.evaluate(() => window.opening);
check(opening.every((s) => s.lasted < 100), `the front page goes quiet when a game opens (${opening.map((s) => Math.round(s.lasted)).join(", ") || "never started"} ms)`);
if (shots) await page.screenshot({ path: `${shots}/clip-talk.png` });

await page.getByRole("button", { name: "Skip to the vote" }).click();
await page.waitForTimeout(1500);
check(fetched.length >= 3 && !fetched.some((f) => quips.includes(f)), `no excuse is downloaded before the vote (${fetched.length} files so far)`);
await page.locator("button.claim-body").first().click();
await drift();
check(fetched.some((f) => quips.includes(f)), "excuses arrive after the vote");
check((await page.evaluate(() => window.sounds.length)) === 2, "the first excuse is heard");
if (shots) await page.screenshot({ path: `${shots}/clip-excuse.png` });

await page.getByRole("button", { name: "Sound on" }).click();
check(await page.getByRole("button", { name: "Sound off" }).isVisible(), "sound can be turned off");
await page.getByRole("button", { name: "Skip the excuses" }).click();
await page.waitForTimeout(1500);
const before = fetched.length;
await page.getByRole("button", { name: "Next round" }).click();
await drift();
check(fetched.length === before, "the next round's clips were already there");

await page.reload();
await page.getByRole("button", { name: /Sound off|Tap for sound/ }).waitFor();
check(true, "the game picks up again after a refresh");

// A phone that can't play the video still gets the suspect.
const other = await browser.newPage({ viewport: { width: 1280, height: 800 } });
await other.route("**/clips/*.mp4", (route) => route.fulfill({ contentType: "video/mp4", body: "not a video" }));
await other.goto(url);
await other.getByRole("button", { name: "Catch the liars" }).click();
await other.locator(".caption .said").nth(2).waitFor();
check((await other.locator(".stage .puppet").count()) === 1 && (await other.locator(".stage video").count()) === 0, "the photograph speaks when the video can't play");
if (shots) await other.screenshot({ path: `${shots}/clip-fallback.png` });
await browser.close();
console.log(failed ? `${failed} problem(s)` : "All good");
process.exit(failed ? 1 : 0);
