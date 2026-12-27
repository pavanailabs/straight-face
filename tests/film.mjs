// The film's whole journey, with a pretend film so it costs nothing: a friend opens the link
// too early, waits, watches it, votes, and sees how the suspect takes the verdict.
// Usage: node tests/film.mjs <voice.wav> <film.mp4> [folder for screenshots]
// Needs the local backend, with PLAYER_FILMS=on and any HEDRA_API_KEY.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const [voice, film, shots] = process.argv.slice(2);
const url = "http://127.0.0.1:5199/";
const problems = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) problems.push(what);
};
const convex = (...args) => execFileSync("npx", ["convex", ...args], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const newest = (table) => JSON.parse(convex("data", table, "--limit", "1", "--order", "desc", "--format", "jsonArray"))[0];
const save = (takeId, fields) => convex("run", "studio:save", JSON.stringify({ takeId, fields }));
if (process.env.DEPLOYMENT) throw new Error("This test invents films, so it only runs on the local backend.");
const WORDS = [["New", 60, 220], ["York", 220, 480], ["has,", 480, 760], ["um,", 900, 1180], ["more", 1300, 1500], ["dogs", 1500, 1800], ["called", 1800, 2100], ["Fido,", 3050, 3500], ["than", 3560, 3800], ["uh,", 4450, 4700], ["Kevin.", 4800, 5300]].map(([text, start, end]) => ({ text, start, end }));

const browser = await chromium.launch({ executablePath: process.env.CH });
async function device(name, viewport) {
  const context = await browser.newContext({ viewport, isMobile: viewport.width < 700, hasTouch: true });
  await context.addInitScript((data) => {
    navigator.mediaDevices.getUserMedia = async () => {
      const context = new AudioContext();
      const source = context.createBufferSource();
      source.buffer = await context.decodeAudioData(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer);
      const out = context.createMediaStreamDestination();
      source.connect(out);
      source.start();
      return out.stream;
    };
  }, readFileSync(voice).toString("base64"));
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => check(false, `${name}: page error ${e.message}`));
  return page;
}
const snap = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const fits = async (page, what) => check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${what} fits the screen`);

const ana = await device("Ana", { width: 390, height: 750 });
await ana.goto(url);
await ana.waitForTimeout(1500);
await fits(ana, "the front page");
await snap(ana, "f0-home");
await ana.getByRole("button", { name: "Take the stand" }).click();
await ana.getByRole("button", { name: "Swap" }).click();
await ana.getByText("That’s a lie. Keep a straight face.").waitFor();
await ana.getByLabel("Your name").fill("Ana");
await ana.getByRole("button", { name: "Next: say it" }).click();
await ana.getByText("to Hedra, which films").waitFor();
check(true, "the player is told about Hedra before recording");
await snap(ana, "f1-ready");
await ana.getByRole("button", { name: "Start talking" }).click();
await ana.waitForTimeout(2500);
await ana.getByRole("button", { name: "I’m done" }).click();
await ana.getByRole("button", { name: "Use this recording" }).click();
await ana.waitForURL(/#\/s\/[a-z0-9]{14}$/);
await ana.getByText("Let’s try that again.").waitFor();
convex("run", "stand:finish", JSON.stringify({ statementId: newest("statements")._id, words: WORDS, audioMs: 6400 }));
await ana.getByRole("heading", { name: "You lied to the court" }).waitFor();

// The pretend key is refused, so from here the film is played by this test.
const take = newest("takes");
check(take.kind === "player" && take.direction.includes("panicking"), "a shaky statement gets a nervous performance");
save(take._id, { status: "spoken", sentAt: Date.now(), readyAt: Date.now() + 42_000 });
await ana.getByText("is being filmed saying it in your voice").waitFor();
await snap(ana, "f2-speaker-waiting");

const ben = await device("Ben", { width: 390, height: 750 });
let leaked = false;
ben.on("websocket", (socket) => socket.on("framereceived", ({ payload }) => (leaked ||= /isTrue|"counts"|wobble|panicking|caught/.test(String(payload)))));
await ben.goto(ana.url());
await ben.getByRole("heading", { name: "getting into character" }).waitFor();
check(/About \d+ seconds left/.test(await ben.locator("main").innerText()), "a friend who's early sees how long is left");
await fits(ben, "the waiting page");
await snap(ben, "f3-early");

const { storageId } = await (await fetch(JSON.parse(convex("run", "studio:uploadUrl", "{}")), { method: "POST", headers: { "Content-Type": "video/mp4" }, body: readFileSync(film) })).json();
save(take._id, { status: "done", output: storageId, doneAt: Date.now() });
await ben.getByRole("button", { name: "Watch the testimony" }).waitFor();
check(true, "the film arrives by itself");
await ben.getByRole("button", { name: "Watch the testimony" }).click();
await ben.waitForTimeout(1800);
check((await ben.locator(".booth video").evaluate((v) => !v.paused && v.currentTime > 0.8)) === true, "the film plays");
check((await ben.locator(".told, .polygraph").count()) === 0, "the marked “um”s stay hidden before the vote");
await snap(ben, "f4-watching");
await ben.getByRole("button", { name: "Play it again" }).waitFor();
check(!leaked, "neither the answer nor the stage directions reach a friend before they vote");
await ben.getByLabel("Your name").fill("Ben");
await ben.getByRole("button", { name: "That’s true" }).click();
await ben.getByRole("heading", { name: "Ana fooled you" }).waitFor();
await ben.locator(".comeback").waitFor();
await ben.waitForTimeout(900);
check((await ben.locator(".polygraph").count()) === 1 && (await ben.locator(".told").count()) > 0, "the marks appear after the vote");
check((await ben.locator(".booth video").evaluate((v) => v.currentTime > 0).catch(() => false)) === true, "the suspect reacts on film");
await fits(ben, "the verdict");
await snap(ben, "f5-verdict");
await ana.getByRole("link", { name: "Open your film" }).waitFor();
await ana.getByText("Ben believed it").waitFor();
check(true, "the speaker gets the film and the vote");
await snap(ana, "f6-speaker");

// If filming fails, nobody is stuck: the drawing speaks instead.
save(take._id, { status: "failed" });
const cat = await device("Cat", { width: 1180, height: 760 });
await cat.goto(ana.url());
await cat.getByRole("button", { name: "Hear the testimony" }).waitFor();
check((await cat.locator(".booth video").count()) === 0, "a film that failed falls back to the drawing");

await browser.close();
console.log(problems.length ? `\n${problems.length} problem(s)` : "\nAll good");
process.exit(problems.length ? 1 : 0);
