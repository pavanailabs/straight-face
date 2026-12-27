// Makes the puppets that act in the films. An image model on Hedra turns each drawing into a calm
// felt puppet, then that puppet into a panicking one and one that's just been caught.
//   node scripts/puppets.mjs paint <deployment> <name>...   orders pictures, about 8 cents each
//   node scripts/puppets.mjs save <deployment>              shrinks them all for filming and the site
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const run = promisify(execFile);
const STYLE = "a hand-made stop-motion puppet photographed on a miniature film set: soft felt and faux fur, glossy glass eyes with visible pupils, tiny real fabric clothes and props";
const KEEP = "Head and shoulders, facing the camera, centred, same framing and same pale blue height-chart wall with thin horizontal lines behind. The whole mouth is clearly visible and closed. Warm studio light. No text, no numbers, no floating drops.";
const calm = (who) => `Recreate this exact character as ${STYLE}. ${who} Keep the same pose, colours and expression. ${KEEP}`;
const same = "The exact same puppet, same set, same framing, same light, but";
const cracking = (what) => `${same} now it is terrified and hiding it badly. ${what} The whole mouth is clearly visible. No text, no numbers.`;
const caught = (what) => `${same} it has just been caught lying. ${what} The whole mouth is clearly visible. No text, no numbers.`;
const PUPPETS = {
  vinnie: {
    calm: "A tough street pigeon: grey felt feathers, an iridescent green and purple neck, a red knitted cap, orange glass eyes with heavy bored eyelids, a gold chain with a small bagel hanging on it, and a short yellow beak made of two separate hinged halves so that it can open.",
    cracking: "Eyes bulging wide open and looking sideways away from the camera, no heavy eyelids now, glistening beads of glass sweat on the face, the red cap knocked crooked, neck feathers standing on end, one loose feather sticking out, shoulders hunched.",
    caught: "The cap has slipped down over one eye, feathers ruffled and moulting, head pulled down into the neck, eyes looking down and away in shame, the bagel on the chain has a big bite missing.",
  },
  marguerite: {
    calm: "An elderly, glamorous rat: mauve-grey fur, big round pink ears, purple eyeshadow on heavy disdainful eyelids, long whiskers, a small gold crown with a red jewel, a pearl necklace and a purple velvet dress.",
    cracking: "Eyes bulging wide open and looking sideways away from the camera, eyeshadow smudged, glistening beads of glass sweat on the forehead, the crown tipping over one ear, whiskers bent and frizzy, one paw clutching the pearls.",
    caught: "The crown has slid down over one eye, mascara running down the cheeks, the pearl necklace has snapped and pearls are hanging loose, ears drooping, eyes looking down and away in shame.",
  },
  doug: {
    calm: "A raccoon pretending to be a man: a real little toupee, a stuck-on fake moustache, a tiny tailored grey suit and a blue tie. The whole mouth must be visible below the moustache.",
    cracking: "Eyes bulging and looking sideways away from the camera, eyebrows shooting up and pinched together, fur damp and clumped with glistening beads of glass sweat on the forehead, the toupee sliding down over one side, one end of the fake moustache peeling off, tie loosened and crooked, shoulders hunched up to the ears.",
    caught: "The fake moustache has come off and hangs from one whisker by a strip of glue, the toupee has slid right off to the side of the head showing a bald felt patch, ears flat, eyes looking down and away in shame, shoulders slumped, tie undone.",
  },
  biscuit: {
    calm: "An unimpressed orange tabby cat: striped faux fur, green glass eyes half closed with boredom, whiskers, a green collar with a small brass bell, tail curled up beside her.",
    cracking: "For once her eyes are wide open with huge round black pupils, looking sideways away from the camera, ears flattened sideways, fur puffed up and standing on end, glistening beads of glass sweat on the forehead, whiskers bent, tail puffed up like a bottle brush.",
    caught: "She does not care at all: eyes closed in smug contentment, chin raised, one small pigeon feather stuck to the corner of her mouth, collar bell turned sideways.",
  },
  pip: {
    calm: "A red squirrel: russet fur, tall tufted ears, a big bushy tail, wide glass eyes, two front teeth, holding a large blue takeaway coffee cup in one paw.",
    cracking: "Eyes enormous with tiny pupils looking sideways away from the camera, one eyelid twitching, fur frazzled and sticking out in every direction, glistening beads of glass sweat on the forehead, the paper coffee cup crushed in its grip with coffee splashing out.",
    caught: "Both paws clutching its own cheeks, the coffee cup tipped over and dripping, ears drooping, fur frazzled, eyes squeezed half shut looking down in shame, front teeth biting the lower lip.",
  },
};
const WORDS = { calm, cracking, caught };
const jobs = Object.entries(PUPPETS).flatMap(([id, poses]) =>
  Object.entries(poses).map(([pose, what]) => ({
    name: `${id}-puppet${pose === "calm" ? "" : `-${pose}`}`,
    file: `${id}-${pose}.jpg`,
    // The first puppet is made from our drawing, and the others from that puppet.
    from: pose === "calm" ? `${id}-straight` : `${id}-puppet`,
    prompt: WORDS[pose](what),
  })),
);

const [command, deployment, ...names] = process.argv.slice(2);
const convex = async (fn, args = {}) => JSON.parse((await run("npx", ["convex", "run", fn, JSON.stringify(args), "--deployment", deployment], { maxBuffer: 64e6 })).stdout || "null");

if (command === "paint" && names.length > 0) {
  await Promise.all(jobs.filter((job) => names.includes(job.name)).map(({ name, from, prompt }) => convex("studio:paint", { name, from, prompt })));
  console.log("Ordered. `npx convex run studio:takes` shows when they're ready.");
} else if (command === "save") {
  const { takes } = await convex("studio:takes");
  const temp = mkdtempSync(join(tmpdir(), "puppets-"));
  mkdirSync("public/puppets", { recursive: true });
  await Promise.all(
    jobs.map(async ({ name, file }) => {
      // The newest original. Pictures this script made smaller have no model.
      const take = takes.find((t) => t.key === name && t.model && t.outputUrl);
      if (!take) throw new Error(`Paint ${name} first.`);
      const [original, small] = [join(temp, `${name}.png`), join(temp, `${name}.jpg`)];
      writeFileSync(original, Buffer.from(await (await fetch(take.outputUrl)).arrayBuffer()));
      const ffmpeg = (width, quality, to) => run("ffmpeg", ["-v", "error", "-y", "-i", original, "-vf", `scale=${width}:-2`, "-q:v", quality, to]);
      await Promise.all([ffmpeg(810, "3", small), ffmpeg(480, "5", `public/puppets/${file}`)]);
      const response = await fetch(await convex("studio:uploadUrl"), { method: "POST", headers: { "Content-Type": "image/jpeg" }, body: readFileSync(small) });
      if (!response.ok) throw new Error(`${name}: upload failed with ${response.status}`);
      await convex("studio:addPortrait", { name, output: (await response.json()).storageId });
    }),
  );
  rmSync(temp, { recursive: true });
  console.log(`${jobs.length} puppets saved`);
} else {
  console.log("node scripts/puppets.mjs paint|save <deployment> [name]...");
  process.exitCode = 1;
}
