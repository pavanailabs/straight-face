// Draws every suspect, calm and caught, as a picture Hedra can bring to life.
// node scripts/portraits.mjs <folder>            saves the pictures
// node scripts/portraits.mjs <folder> --upload [deployment]   and adds them to the studio
import { execFile } from "node:child_process";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { promisify } from "node:util";
import { chromium } from "playwright-core";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const [folder, flag, deployment] = process.argv.slice(2);
mkdirSync(folder, { recursive: true });
const vite = await createServer({ server: { middlewareMode: true, hmr: false, ws: false }, appType: "custom", logLevel: "error" });
const { Character } = await vite.ssrLoadModule("/scripts/drawings/Character.tsx");
const styles = readFileSync("scripts/drawings/drawings.css", "utf8");
const executablePath = process.env.CHROMIUM_PATH ?? process.env.CH;
const browser = await chromium.launch(executablePath && existsSync(executablePath) ? { executablePath } : {});

const { CAST } = await vite.ssrLoadModule("/src/lib/cast.ts");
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
  const where = deployment ? ["--deployment", deployment] : [];
  const convex = async (fn, args = {}) => JSON.parse((await promisify(execFile)("npx", ["convex", "run", fn, JSON.stringify(args), ...where])).stdout);
  await Promise.all(
    poses.map(async ({ name }) => {
      const response = await fetch(await convex("studio:uploadUrl"), { method: "POST", headers: { "Content-Type": "image/png" }, body: readFileSync(`${folder}/${name}.png`) });
      if (!response.ok) throw new Error(`${name}: upload failed with ${response.status}`);
      await convex("studio:addPortrait", { name, output: (await response.json()).storageId });
    }),
  );
  console.log(`${poses.length} portraits added to the studio`);
}
