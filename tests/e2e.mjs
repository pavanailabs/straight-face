// Plays the real app in real browsers: one full game alone, and one with two players at
// the same time. Needs `npx convex dev` and `npm run dev` running.
// Usage: node tests/e2e.mjs [url] [folder for screenshots]
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { chromium } from "playwright-core";

const url = process.argv[2] ?? "http://127.0.0.1:5199/";
const shots = process.argv[3];
const executablePath = process.env.CHROMIUM_PATH ?? process.env.CH;
const browser = await chromium.launch(executablePath && existsSync(executablePath) ? { executablePath } : {});
// Set DEPLOYMENT to test a site that uses an online server.
const onServer = process.env.DEPLOYMENT ? ["--deployment", process.env.DEPLOYMENT] : [];
const problems = [];
const check = (ok, what) => {
  console.log(`${ok ? "ok  " : "FAIL"} ${what}`);
  if (!ok) problems.push(what);
};

async function player(name, viewport) {
  const context = await browser.newContext({ viewport, isMobile: viewport.width < 700, hasTouch: true });
  const page = await context.newPage();
  page.setDefaultTimeout(12_000);
  page.on("pageerror", (e) => check(false, `${name}: page error ${e.message}`));
  page.on("console", (m) => m.type() === "error" && check(false, `${name}: ${m.text()}`));
  return page;
}
const snap = (page, name) => shots && page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });

/** Hears out the excuses in the first round and skips them after that. */
async function finishReveal(page, round) {
  if (round > 1) await page.getByRole("button", { name: "Skip the excuses" }).click();
  await page.locator(".after").waitFor({ timeout: 25_000 });
}

async function vote(page, round, position) {
  await page.getByText(`Round ${round} of 3`).waitFor();
  await page.getByRole("button", { name: "Skip to the vote" }).click();
  await page.locator("button.claim-body").nth(position).click();
}

/** Bars must match the numbers printed next to them. */
async function barsAreHonest(page) {
  return page.$$eval(".bars", (charts) =>
    charts.every((chart) => {
      const rows = [...chart.querySelectorAll("dd")].map((dd) => ({
        n: Number(dd.querySelector("b").textContent.replaceAll(",", "")),
        w: dd.querySelector("i").getBoundingClientRect().width,
        full: dd.querySelector(".track").getBoundingClientRect().width,
      }));
      const top = Math.max(...rows.map((r) => r.n));
      return rows.every((r) => Math.abs(r.w - Math.max(3, (r.n / top) * r.full)) < 2);
    }),
  );
}

async function alone() {
  // The part of a phone that is left once the browser has drawn its own bars.
  const page = await player("solo", { width: 390, height: 664 });
  const atTop = () => page.waitForFunction(() => scrollY === 0, null, { timeout: 2000 }).then(() => true, () => false);
  await page.goto(url);
  await page.getByRole("button", { name: "Catch the liars" }).click();
  let right = 0;
  const topics = new Set();
  for (let round = 1; round <= 3; round++) {
    await page.getByText(`Round ${round} of 3`).waitFor();
    const started = await atTop();
    if (round === 1) {
      await page.waitForTimeout(3200);
      await snap(page, "solo-talk");
      await page.getByRole("button", { name: "Skip to the vote" }).click();
      const bottom = await page.locator(".claim").last().evaluate((el) => el.getBoundingClientRect().bottom);
      check(bottom <= 664, `all three cards fit a phone screen (${Math.round(bottom)} of 664 px)`);
      await snap(page, "solo-vote");
      await page.evaluate(() => scrollTo(0, 9999));
      await page.locator("button.claim-body").nth(1).click();
    } else await vote(page, round, round % 3);
    await page.locator(".stamp").first().waitFor();
    check(started && (await atTop()), `solo round ${round}: starts and reveals with the suspects in view`);
    if (round === 1) {
      const excuses = new Set();
      for (let i = 0; i < 3; i++) {
        // Each suspect gets the screen to themselves, so wait for a name that's new.
        const heard = [...excuses];
        await page.waitForFunction((heard) => {
          const text = document.querySelector(".stage .stamp") && document.querySelector(".caption .visually-hidden")?.textContent;
          return text && !heard.includes(text);
        }, heard);
        excuses.add(await page.locator(".caption .visually-hidden").textContent());
        await page.waitForTimeout(900);
        if (i === 1) await snap(page, "solo-excuse");
      }
      check(excuses.size === 3, `all three have the last word (${[...excuses].join(" | ")})`);
    }
    await finishReveal(page, round);
    topics.add(await page.locator(".topic").textContent());
    const stamps = await page.locator(".stamp").allTextContents();
    check(stamps.filter((s) => s === "Honest").length === 1 && stamps.filter((s) => s === "Liar").length === 2, `solo round ${round}: one honest, two liars`);
    if ((await page.locator(".headline").textContent()).includes("saw right through")) right++;
    if (round === 1) {
      await page.waitForTimeout(700);
      check(await barsAreHonest(page), "bar lengths match their numbers");
      check(/ran these three queries on [\d,]+ rows/.test(await page.locator(".source").textContent()), "queries ran in the browser");
      await snap(page, "solo-reveal");
    }
    await page.evaluate(() => scrollTo(0, 9999));
    await page.getByRole("button", { name: round < 3 ? "Next round" : "See how you did" }).click();
  }
  await page.getByText(`${right} out of 3`).waitFor();
  check(await atTop(), "the result shows from the top");
  check(topics.size === 3, "three different rounds");
  check(true, `solo game ends with the right score (${right} out of 3)`);
  await page.locator(".bubble").waitFor();
  check(true, "a suspect comments on the score");
  await page.waitForTimeout(1500);
  await snap(page, "solo-final");
  await page.getByRole("button", { name: "Play again" }).click();
  await page.getByText("Round 1 of 3").waitFor();
  check(true, "a second solo game starts");
}

async function together() {
  const [ana, ben] = await Promise.all([player("Ana", { width: 1280, height: 860 }), player("Ben", { width: 390, height: 844 })]);
  await ana.goto(url);
  await ana.getByRole("button", { name: "Play with friends" }).click();
  await ana.getByLabel("Your name").fill("Ana");
  await ana.getByRole("button", { name: "Open a room" }).click();
  await ana.locator(".big-code").waitFor();
  const link = ana.url();
  await ben.goto(link);
  await ben.getByLabel("Your name").fill("Ben");
  await ben.getByRole("button", { name: /Join room/ }).click();
  await ana.getByText("Ben", { exact: true }).waitFor();
  check(true, "Ben joins from the link and Ana sees it");
  await snap(ana, "party-lobby");
  await ana.getByRole("button", { name: "Start the game" }).click();
  for (let round = 1; round <= 3; round++) {
    await vote(ana, round, 0);
    if (round === 1) {
      await ana.getByText("Waiting for Ben").waitFor();
      check((await ben.locator(".stamp").count()) === 0, "Ben sees no answer while he still has to vote");
      await ben.getByRole("button", { name: "Skip to the vote" }).click();
      const names = await Promise.all([ana, ben].map((p) => p.locator(".suspects .placard").allTextContents()));
      check(names[0].length === 3 && names[0].join() === names[1].join(), "both screens show the same line-up");
      await ben.locator("button.claim-body").nth(1).click();
    } else await vote(ben, round, 1);
    await Promise.all([ana, ben].map((p) => finishReveal(p, round)));
    if (round === 1) {
      const stamps = await Promise.all([ana, ben].map((p) => p.locator(".stamp").allTextContents()));
      check(stamps[0].join() === stamps[1].join(), "both screens reveal the same answer");
      check((await ben.getByRole("button", { name: "Next round" }).count()) === 0, "only the host can move on");
      await snap(ana, "party-reveal");
    }
    await ana.getByRole("button", { name: round < 3 ? "Next round" : "See how you did" }).click();
  }
  await Promise.all([ana, ben].map((p) => p.getByText("Final scores").waitFor()));
  const tables = await Promise.all([ana, ben].map((p) => p.locator(".table li").allTextContents()));
  check(tables[0].join() === tables[1].join() && tables[0].length === 2, `both screens show the same final scores (${tables[0].join(" / ")})`);
  await snap(ben, "party-final");
  await ben.reload();
  await ben.getByText("Final scores").waitFor();
  check(true, "Ben is still in the room after a refresh");

  // The last round leads to the stand, and what Ana says there shows up on Ben's score screen.
  const code = /[A-Z]{4}$/.exec(ben.url())[0];
  await ana.getByRole("button", { name: "Now you take the stand" }).click();
  await ana.getByRole("button", { name: `Back to room ${code}` }).waitFor();
  const convex = (...args) => execFileSync("npx", ["convex", ...args, ...onServer], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  const claim = { topic: "dogs", a: "Fido", b: "Kevin" };
  const slug = JSON.parse(convex("run", "stand:testify", JSON.stringify({ token: "e2e-stand-token-0001", name: "Ana", character: "vinnie", claim, roomCode: code })));
  const row = JSON.parse(convex("data", "statements", "--limit", "5", "--order", "desc", "--format", "jsonArray")).find((r) => r.slug === slug);
  await ben.waitForTimeout(1500);
  if (!(await ben.getByRole("button", { name: "Ana swears it’s true, through Vinnie" }).count())) {
    // No speech key on this backend, so the words are filled in here.
    convex("run", "stand:finish", JSON.stringify({ statementId: row._id, words: [{ text: "Fido", start: 0, end: 300 }], audioMs: 400 }));
  }
  await ben.getByRole("button", { name: "Ana swears it’s true, through Vinnie" }).click();
  await ben.getByRole("heading", { name: "Ana takes the stand" }).waitFor();
  check(true, "a statement from the room appears on the score screen and opens");
  await snap(ben, "party-stand");
}

async function wrongTurns() {
  const page = await player("visitor", { width: 390, height: 844 });
  await page.goto(`${url}#/ZZZZ`);
  await page.getByText("That room has closed.").waitFor();
  check(true, "a dead link explains itself");
  await page.getByRole("button", { name: "Go to the start" }).click();
  await page.getByRole("button", { name: "I have a code" }).click();
  await page.getByLabel("Room code").fill("AB");
  await page.getByRole("button", { name: "Join", exact: true }).click();
  await page.getByText("four letters").waitFor();
  check(true, "a short code is refused");
  check((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "no sideways scrolling on a phone");
}

const results = await Promise.allSettled([alone(), together(), wrongTurns()]);
for (const r of results) if (r.status === "rejected") check(false, r.reason.message.split("\n").slice(0, 3).join(" "));
await browser.close();
console.log(problems.length ? `${problems.length} problem(s)` : "All good");
process.exit(problems.length ? 1 : 0);
