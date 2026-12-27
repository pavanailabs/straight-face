// Measures the promise the game makes: one "um", one pause you can hear or one repeated word is
// enough to bring out the panicking puppet, and only a smooth answer keeps the calm one.
//
//   node scripts/um-test.mjs --list                  shows every recording and the puppet it should get
//   node scripts/um-test.mjs --deployment <name>     makes the recordings, sends them, writes docs/um-test.md
//   node scripts/um-test.mjs --report                writes docs/um-test.md again from the saved results
//
// A stopped run carries on where it left off. Add --fresh to start again.
//
// The recordings are made here with the Mac's built-in voices (`say`), so this needs a Mac. Each
// one goes to `measure:hear` on a deployment that has ASSEMBLYAI_API_KEY set: AssemblyAI writes
// it down, the game's own rules pick the puppet, and nothing is filmed or kept.
//
// The list below and what each recording should get were committed before any of them was sent.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { sentenceFor } from "../shared/claims.ts";

const CLAIMS = [
  { topic: "dogs", a: "Kevin", b: "Fido" },
  { topic: "dogs", a: "Batman", b: "Chewbacca" },
  { topic: "dogs", a: "Pickles", b: "Waffles" },
  { topic: "dogs", a: "Elvis", b: "Gary" },
  { topic: "restaurants", a: "Thai", b: "Mexican" },
  { topic: "restaurants", a: "Italian", b: "Chinese" },
  { topic: "restaurants", a: "Korean", b: "Greek" },
  { topic: "restaurants", a: "Turkish", b: "Irish" },
  { topic: "trees", a: "ginkgo", b: "cherry" },
  { topic: "trees", a: "red maple", b: "pin oak" },
  { topic: "trees", a: "honeylocust", b: "sweetgum" },
  { topic: "trees", a: "American elm", b: "willow oak" },
];
const VOICES = [
  { voice: "Samantha", accent: "American" },
  { voice: "Daniel", accent: "British" },
  { voice: "Karen", accent: "Australian" },
  { voice: "Rishi", accent: "Indian" },
];
const PAUSE_MS = 700;
/** How each sentence is said, and the puppet the game promises for it. */
const WAYS = [
  { way: "smooth", label: "Said smoothly", expected: "calm" },
  { way: "um", label: "With one “um”", expected: "cracking" },
  { way: "pause", label: `With one ${PAUSE_MS / 1000}-second pause`, expected: "cracking" },
  { way: "repeat", label: "With one repeated word", expected: "cracking" },
];
const SHOWN = { calm: "calm", cracking: "panicking" };

/** The hesitation goes after "more" in every other claim, and before "than" in the rest. */
function split(claim, index) {
  const sentence = sentenceFor(claim);
  const early = index % 2 === 0;
  const at = early ? sentence.indexOf(" more ") + " more".length : sentence.indexOf(" than ");
  return { before: sentence.slice(0, at), after: sentence.slice(at + 1), early };
}
function recordings() {
  return CLAIMS.flatMap((claim, index) => {
    const { before, after, early } = split(claim, index);
    const said = {
      smooth: `${before} ${after}`,
      um: `${before}, um, ${after}`,
      pause: `${before} [[slnc ${PAUSE_MS}]] ${after}`,
      // Starting a word again: "more, more dogs" or "than, than Chewbacca".
      repeat: early ? `${before}, more ${after}` : `${before} than, ${after}`,
    };
    const written = { ...said, pause: `${before} [${PAUSE_MS / 1000} s of silence] ${after}` };
    return VOICES.flatMap(({ voice, accent }) =>
      WAYS.map(({ way, expected }) => ({ id: `${index + 1}-${voice}-${way}`, ...claim, voice, accent, way, expected, toSay: said[way], said: written[way] })),
    );
  });
}

const RESULTS = new URL("../docs/um-test.json", import.meta.url);
const REPORT = new URL("../docs/um-test.md", import.meta.url);
const flag = (name) => process.argv.includes(name);
const option = (name) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : undefined);

function report({ startedAt, rows }) {
  const count = (some, puppet) => some.filter((r) => r.puppet === puppet).length;
  const lines = [
    "# The “um” test",
    "",
    "The game promises that one “um” is enough to bring out the panicking puppet, and that only a",
    "smooth answer keeps the calm one. A pause you can hear, or a word said twice, should do the same",
    "as an “um”. This is that promise, measured.",
    "",
    `Run on ${startedAt.slice(0, 10)} with \`node scripts/um-test.mjs\`. This file is written by that script.`,
    "",
    "## What was done",
    "",
    `- ${CLAIMS.length} claims a player could make, ${CLAIMS.length / 3} from each topic, were each recorded ${WAYS.length} ways: smoothly, with one “um”, with one ${PAUSE_MS / 1000}-second pause, and with one word said twice.`,
    `- Each was recorded in ${VOICES.length} computer voices that come with a Mac: ${VOICES.map((v) => `${v.voice} (${v.accent})`).join(", ")}. That makes ${rows.length} recordings, ${Math.round(rows.reduce((sum, r) => sum + r.audioMs, 0) / 60_000)} minutes of sound in all.`,
    "- Every recording went through the same two steps as a player's. AssemblyAI wrote it down with a time for every word, and the game's own rules picked the puppet (`convex/measure.ts`, which calls the same code as `convex/stand.ts`).",
    "- The list of recordings, and the puppet each one should get, was committed before any of them was sent.",
    "",
    "## Result",
    "",
    "| How it was said | Recordings | Calm puppet | Panicking puppet | As promised |",
    "| --- | ---: | ---: | ---: | ---: |",
    ...WAYS.map(({ way, label, expected }) => {
      const some = rows.filter((r) => r.way === way);
      return `| ${label} | ${some.length} | ${count(some, "calm")} | ${count(some, "cracking")} | ${count(some, expected)} of ${some.length} |`;
    }),
    "",
  ];
  const wrong = rows.filter((r) => r.puppet !== r.expected);
  if (wrong.length === 0) lines.push("Every recording got the puppet the game promises.", "");
  else {
    lines.push(`${wrong.length} of ${rows.length} recordings got the other puppet:`, "");
    for (const r of wrong) lines.push(`- ${r.voice}, ${r.way}: “${r.said}” was heard as “${r.heard}”. Marks: ${r.tells.join(", ") || "none"}. Score ${r.wobble}, so the ${SHOWN[r.puppet]} puppet.`);
    lines.push("");
  }
  lines.push(
    "## What this does and doesn't show",
    "",
    "- **These are computer voices, not people.** They say “um” cleanly and pause for exactly as long as they're told. A person mumbles, trails off and stops for breath, and none of that was measured here.",
    "- **The sound never went through a phone's microphone.** Each recording was a clean file sent straight to the server.",
    "- **The pause limit was set earlier from recordings in these same four voices** (see the 26 December entry in `hackathon.md`), so the pause row is the least surprising of the three.",
    "- **It is one run.** AssemblyAI may hear the same file differently another day.",
    "- **A panicking puppet is not a lie.** The puppet follows how a claim was said and never whether it is true. That is the joke.",
    "",
    "## Every recording",
    "",
    "The score is the game's 0 to 100 measure of how shaky a recording was. Under 25 gets the calm puppet.",
    "",
    "| # | Voice | What was said | What AssemblyAI heard | Marks | Score | Puppet | As promised |",
    "| ---: | --- | --- | --- | --- | ---: | --- | :---: |",
    ...rows.map((r, i) => `| ${i + 1} | ${r.voice} | ${r.said} | ${r.heard} | ${r.tells.join(", ") || "none"} | ${r.wobble} | ${SHOWN[r.puppet]} | ${r.puppet === r.expected ? "yes" : "**no**"} |`),
    "",
  );
  return lines.join("\n");
}

const all = recordings();
if (flag("--list")) {
  for (const r of all) console.log(`${r.id.padEnd(22)} ${SHOWN[r.expected].padEnd(10)} ${r.said}`);
  console.log(`${all.length} recordings`);
  process.exit(0);
}
if (flag("--report")) {
  writeFileSync(REPORT, report(JSON.parse(readFileSync(RESULTS, "utf8"))));
  process.exit(0);
}

const deployment = option("--deployment");
if (!deployment) {
  console.error("Say which deployment has the AssemblyAI key: node scripts/um-test.mjs --deployment <name>");
  process.exit(1);
}
const saved = !flag("--fresh") && existsSync(RESULTS) ? JSON.parse(readFileSync(RESULTS, "utf8")) : { startedAt: new Date().toISOString(), rows: [] };
const done = new Map(saved.rows.map((r) => [r.id, r]));
const folder = mkdtempSync(join(tmpdir(), "um-test-"));
try {
  for (const [i, r] of all.entries()) {
    if (!done.has(r.id)) {
      const file = join(folder, `${r.id}.wav`);
      // 16 kHz, one channel, 16 bits: what the game's own recorder makes.
      execFileSync("say", ["-v", r.voice, "--file-format=WAVE", "--data-format=LEI16@16000", "-o", file, r.toSay]);
      const args = JSON.stringify({ wav: readFileSync(file).toString("base64"), a: r.a, b: r.b });
      const out = execFileSync("npx", ["convex", "run", "measure:hear", args, "--deployment", deployment], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], maxBuffer: 16e6 });
      const { toSay: _toSay, ...kept } = r;
      done.set(r.id, { ...kept, ...JSON.parse(out) });
      saved.rows = all.filter((x) => done.has(x.id)).map((x) => done.get(x.id));
      writeFileSync(RESULTS, `${JSON.stringify(saved, null, 2)}\n`);
    }
    const now = done.get(r.id);
    console.log(`${String(i + 1).padStart(3)}/${all.length} ${now.puppet === now.expected ? "ok  " : "MISS"} ${r.id.padEnd(22)} ${String(now.wobble).padStart(3)} ${SHOWN[now.puppet].padEnd(10)} ${now.heard}`);
  }
} finally {
  rmSync(folder, { recursive: true, force: true });
}
writeFileSync(REPORT, report(saved));
const right = saved.rows.filter((r) => r.puppet === r.expected).length;
console.log(`${right} of ${saved.rows.length} recordings got the puppet the game promises. Written to docs/um-test.md.`);
