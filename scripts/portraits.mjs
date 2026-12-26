// Draws every suspect, calm and caught, as a picture Hedra can bring to life.
// node scripts/portraits.mjs <folder>            saves the pictures
// node scripts/portraits.mjs <folder> --upload   and adds them to the studio
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { chromium } from "playwright-core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const [folder, flag] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const { Character, CAST } = await vite.ssrLoadModule("/src/components/Character.tsx");
const styles = readFileSync("src/styles.css", "utf8");
const executablePath = process.env.CHROMIUM_PATH ?? process.env.CH;
const browser = await chromium.launch(executablePath && existsSync(executablePath) ? { executablePath } : {});

const poses = Object.keys(CAST).flatMap((id) => [
  { name: `${id}-straight`, id, mood: "idle" },
  { name: `${id}-caught`, id, mood: "caught" },
]);
await Promise.all(
  poses.map(async ({ name, id, mood }) => {
    const page = await browser.newPage({ viewport: { width: 540, height: 720 }, deviceScaleFactor: 2 });
    const drawing = renderToStaticMarkup(createElement(Character, { id, mood }));
    await page.setContent(`<style>${styles} body{margin:0} .booth{width:540px;height:720px!important;border-radius:0}</style><div class="booth ${id}">${drawing}</div>`);
    // Long enough for a moustache to finish falling off.
    await page.waitForTimeout(1700);
    await page.screenshot({ path: `${folder}/${name}.png` });
  }),
);
await Promise.all([browser.close(), vite.close()]);
console.log(`${poses.length} portraits saved`);

if (flag === "--upload") {
  const convex = (fn, args = {}) => JSON.parse(execFileSync("npx", ["convex", "run", fn, JSON.stringify(args)], { encoding: "utf8" }));
  for (const { name } of poses) {
    const response = await fetch(convex("studio:uploadUrl"), { method: "POST", headers: { "Content-Type": "image/png" }, body: readFileSync(`${folder}/${name}.png`) });
    if (!response.ok) throw new Error(`${name}: upload failed with ${response.status}`);
    convex("studio:addPortrait", { name, output: (await response.json()).storageId });
  }
  console.log(`${poses.length} portraits added to the studio`);
}
