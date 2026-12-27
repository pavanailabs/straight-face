// Takes the stand in a real browser with a recorded voice as the microphone, then has a
// friend on another device listen, vote and see the truth.
// Usage: node tests/stand.mjs <voice.wav> [url] [folder for screenshots]
// Without an AssemblyAI key on the local backend, the word times below stand in for its answer.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

const [voice, url = "http://127.0.0.1:5199/", shots] = process.argv.slice(2);
const problems = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) problems.push(what);
};
// Set DEPLOYMENT to test a site that uses an online server.
const onServer = process.env.DEPLOYMENT ? ["--deployment", process.env.DEPLOYMENT] : [];
const convex = (...args) => execFileSync("npx", ["convex", ...args, ...onServer], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
const real = /^ASSEMBLYAI_API_KEY$/m.test(convex("env", "list"));
console.log(real ? "Using the real AssemblyAI." : "No AssemblyAI key: using stand-in word times.");
const WORDS = [["New", 60, 220], ["York", 220, 480], ["has,", 480, 760], ["um,", 900, 1180], ["more", 1300, 1500], ["dogs", 1500, 1800], ["called", 1800, 2100], ["Fido,", 3050, 3500], ["than", 3560, 3800], ["uh,", 4450, 4700], ["Kevin.", 4800, 5300]].map(([text, start, end]) => ({ text, start, end }));

const browser = await chromium.launch({
  executablePath: process.env.CH,
});
/** Plays the recorded voice into the page as if it came from the microphone. */
const voiceData = readFileSync(voice).toString("base64");
function pretendMicrophone(data) {
  navigator.mediaDevices.getUserMedia = async () => {
    const context = new AudioContext();
    const source = context.createBufferSource();
    source.buffer = await context.decodeAudioData(Uint8Array.from(atob(data), (c) => c.charCodeAt(0)).buffer);
    const out = context.createMediaStreamDestination();
    source.connect(out);
    source.start();
    return out.stream;
  };
}
async function device(name, viewport, allowMic = true) {
  const context = await browser.newContext({ viewport, isMobile: viewport.width < 700, hasTouch: true });
  if (allowMic) await context.addInitScript(pretendMicrophone, voiceData);
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => check(false, `${name}: page error ${e.message}`));
  page.on("console", (m) => m.type() === "error" && check(false, `${name}: ${m.text()}`));
  return page;
}
const snap = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
const fits = async (page, what) => check(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${what} fits the screen`);

const ana = await device("Ana", { width: 390, height: 844 });
await ana.goto(url);
await snap(ana, "s0-home");
check(await ana.getByRole("button", { name: "Speak and record your own lie" }).isVisible(), "the home page says where to speak");
await ana.getByRole("button", { name: "Help" }).click();
await ana.getByText("My microphone isn’t working.").click();
check(await ana.getByText("open it in Safari or Chrome instead").isVisible(), "help answers the microphone question");
await fits(ana, "help");
await ana.getByRole("button", { name: "Close" }).click();
await ana.getByRole("button", { name: "Take the stand" }).click();
await ana.getByText("That’s true. Make them doubt it.").waitFor();
await fits(ana, "the claim page");
await snap(ana, "s1-claim-true");
await ana.getByRole("button", { name: "Swap" }).click();
await ana.getByText("That’s a lie. Keep a straight face.").waitFor();
check(true, "swapping the names turns the truth into a lie");
await ana.getByLabel("More", { exact: true }).fill("Xyzzyx");
await ana.getByText("Fewer than five dogs in New York are called Xyzzyx").waitFor();
check(await ana.getByRole("button", { name: "Next: say it" }).isDisabled(), "a name nobody has can't be used");
await ana.getByLabel("More", { exact: true }).fill("fido");
await ana.getByText("That’s a lie. Keep a straight face.").waitFor();
await ana.getByLabel("Your name").fill("Ana");
await snap(ana, "s2-claim-lie");
await ana.getByRole("button", { name: "Next: say it" }).click();
check((await ana.evaluate(() => scrollY)) === 0, "the recording step opens at the top");
await ana.getByRole("button", { name: "Start talking" }).click();
await ana.waitForTimeout(3200);
await snap(ana, "s3-recording");
await ana.waitForTimeout(3300);
await ana.getByRole("button", { name: "I’m done" }).click();
await ana.getByRole("button", { name: "Use this recording" }).waitFor();
await fits(ana, "the recording page");
await snap(ana, "s4-recorded");
await ana.getByRole("button", { name: "Play it back" }).click();
await ana.waitForTimeout(500);
await ana.getByRole("button", { name: "Use this recording" }).click();
await ana.waitForURL(/#\/s\/[a-z0-9]{14}$/);
if (!real) {
  await ana.getByText("Let’s try that again.").waitFor();
  check(await ana.getByText("stenographer is away").isVisible(), "without a key, the player is told plainly");
  const [row] = JSON.parse(convex("data", "statements", "--limit", "1", "--order", "desc", "--format", "jsonArray"));
  convex("run", "stand:finish", JSON.stringify({ statementId: row._id, words: WORDS, audioMs: 6400 }));
}
await ana.getByRole("heading", { name: "You lied to the court" }).waitFor({ timeout: 20_000 });
await ana.locator(".claim .bars b").first().waitFor();
await fits(ana, "the speaker's page");
await snap(ana, "s5-speaker");
check((await ana.locator(".jury li").count()) === 3, "three animals judge the speaker");
console.log("     heard:", (await ana.locator(".transcript").innerText()).trim());
console.log("     marks:", await ana.locator(".polygraph").getAttribute("aria-label"));

// lie.wav really contains an "um", an "uh" and two long silences, so all four must be found.
const marks = (await ana.locator(".polygraph").getAttribute("aria-label")).split(": ")[1]?.split(", ") ?? [];
check(marks.filter((m) => /^(u+m+|u+h+|e+r+m*)$/.test(m)).length === 2, `both fillers are caught (${marks.join(", ")})`);
check(marks.filter((m) => / s$/.test(m)).length >= 2, "both long pauses are caught");

const link = ana.url();
const ben = await device("Ben", { width: 1180, height: 800 }, false);
let leaked = false;
ben.on("websocket", (socket) => socket.on("framereceived", ({ payload }) => (leaked ||= /isTrue|"counts"|wobble/.test(String(payload)))));
await ben.goto(link);
await ben.getByRole("heading", { name: "Ana takes the stand" }).waitFor();
await ben.getByRole("button", { name: "Hear the testimony" }).click();
await ben.waitForTimeout(2600);
await snap(ben, "s6-listening");
await ben.getByRole("button", { name: "Play it again" }).waitFor();
await snap(ben, "s7-ballot");
check(!leaked, "the answer isn't sent to a friend before they vote");
await ben.getByLabel("Your name").fill("Ben");
await ben.getByRole("button", { name: "That’s true" }).click();
await ben.getByRole("heading", { name: "Checking the records…" }).waitFor();
check((await ben.locator(".stamp").count()) === 0, "the verdict waits for the query");
await ben.getByRole("heading", { name: "Ana fooled you" }).waitFor();
await ben.waitForTimeout(700);
await fits(ben, "the friend's page");
await snap(ben, "s8-fooled");
await ana.getByText("Ben believed it").waitFor();
check(true, "the vote appears on the speaker's phone by itself");
await ben.reload();
await ben.getByRole("heading", { name: "Ana fooled you" }).waitFor();
check(true, "a refresh keeps the vote");

await ana.getByRole("button", { name: "Delete my recording" }).click();
await ana.getByRole("button", { name: "Yes, delete my recording" }).click();
await ben.getByText("This statement has been deleted.").waitFor();
check(true, "deleting removes it from the friend's screen too");

await browser.close();
console.log(problems.length ? `\n${problems.length} problem(s)` : "\nAll good");
process.exit(problems.length ? 1 : 0);
