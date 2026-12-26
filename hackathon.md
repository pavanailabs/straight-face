# Hackathon log

- **Project:** Straight Face
- **Event:** Build Break
- **What it does:** A party game about lying. Players swear out loud, in their own voice, to something about New York that may not be true, and a cartoon animal says it for them. A joke lie detector marks their pauses, friends vote from a link, then a SQL query over New York City open data shows the truth. A warm-up game has three animals to catch out first.
- **Live app:** https://pavanailabs.github.io/straight-face/
- **Repo:** https://github.com/pavanailabs/straight-face
- **Frontend:** GitHub Pages
- **Convex deployment:** https://merry-crane-626.convex.cloud
- **Components:** @convex-dev/rate-limiter
- **Partner stack:** convex, assemblyai
- **Convex features:** schema, indexes, queries, mutations, actions, internal functions, scheduled functions, crons, realtime queries, file storage, declared environment variables, registered component
- **Auth:** none
- **AI models:** AssemblyAI universal-3-6-pro (speech to text) and AssemblyAI text-to-speech voices
- **Started:** 2026-12-25T10:05:57Z
- **Last updated:** 2026-12-26T18:48:57Z

## Partner evidence

- **Convex:** rooms, players, secret votes, scores and round timing. Every screen subscribes to one live query, scheduled functions close the vote and move on if the host leaves, crons delete old rooms and recordings, and the rate limiter component caps new rooms, recordings and films. Recordings sit in file storage, and votes on them appear live on the speaker's screen (`convex/schema.ts`, `convex/game.ts`, `convex/stand.ts`, `convex/limits.ts`, `convex/crons.ts`, `convex/convex.config.ts`, `src/App.tsx`)
- **AssemblyAI:** writes down each player's recording with a time for every word, "um"s included, which is what the joke lie detector measures. Its voices speak all 36 warm-up lines, and read a claim out for players without a microphone (`convex/stand.ts`, `convex/studio.ts`, `convex/convex.config.ts`, `convex/content/cast.ts`, `convex/content/clips.ts`)

## Log

### 2026-12-25 - 5e98728
Built the game server: rooms, joining by code, secret votes, scoring, timers and
clean-up of old rooms. Saved fixed copies of five NYC Open Data sets and wrote six
rounds, each claim with its own SQL query. A checker runs all 18 queries and rejects a
round unless exactly one claim is true and none is a near-tie. Tests cover secrecy,
scoring, timers and limits. Convex features: schema, indexes, queries, mutations,
scheduled functions, cron, rate limiter component (`convex/schema.ts`,
`convex/game.ts`, `convex/crons.ts`, `convex/content/rounds.ts`,
`shared/checkRounds.ts`, `scripts/fetch-data.mjs`, `tests/`).

### 2026-12-25 - 33d0653
Made it playable. Five characters drawn in code stand in a police line-up, speak in
captioned bubbles and react when they're caught. At the reveal, the player's own browser
runs the three queries in SQLite and draws the numbers as bars. Five-round games work
alone or with friends from a room link. A browser test plays a full solo game and a full
two-player game, and it checks that bar lengths match their numbers after an early
version got that wrong. Everything has run on a local Convex backend only
(`src/components/`, `src/lib/sql.ts`, `src/styles.css`, `tests/e2e.mjs`).

### 2026-12-25 - 45a419f
Rewrote the script so each suspect has a running joke, and gave all 18 claims a line for
after the truth comes out: liars make excuses, honest ones gloat. The server only sends
those lines once voting has closed, and a test checks that. Doug's toupee and moustache
slip when he's caught, and the cat closes her eyes and knocks her own name plate off the
wall. The final score now gets a comment from a suspect. The Liar stamp hid the
moustache on phones at first, so it moved (`convex/content/rounds.ts`,
`convex/game.ts`, `src/components/Character.tsx`, `src/components/Reveal.tsx`,
`src/components/Final.tsx`, `src/styles.css`).

### 2026-12-25 - 45cab4f
The new jokes were longer, and measuring showed the speech bubble pushing the voting
cards up to 45 px while people were trying to tap them. Cut every line to 100 characters
or fewer and reserved the space, so the cards now stay still. On a 390 by 664 window all
three cards fit without scrolling, each new part of a round starts with the suspects in
view, and the next button stays on screen. Tested in phone-sized browser windows, not
yet on a phone (`convex/content/rounds.ts`, `src/components/RoundScreen.tsx`,
`src/styles.css`, `tests/rounds.test.ts`, `tests/e2e.mjs`).

### 2026-12-26 - 8ac03ba
Each suspect now gets a close-up while they talk or make excuses, with the evidence
under the excuse. The game can play a recorded clip for each line, in time with the
captions, and falls back to the drawn suspect if a clip can't load. Excuse clips are
only sent after the vote. Built the studio that will make those clips: internal Convex
actions ask AssemblyAI for the voice and word times, then Hedra for the video, and refuse
any job that would take the total past a fixed spending limit. So far the studio has only
run against stand-ins in tests, and playback was checked with pretend clips, so no
partner is listed for it yet (`convex/studio.ts`, `convex/content/cast.ts`,
`src/components/Interview.tsx`, `src/lib/clips.ts`, `src/lib/sound.ts`,
`scripts/portraits.mjs`, `scripts/save-clips.mjs`, `tests/studio.test.ts`,
`tests/clips.mjs`).

### 2026-12-26 - d9f7bea
Turned the game around: now the player is the one who has to lie. They pick two names, a
query on their own device privately tells them whether the claim is true, and they say it
out loud. The browser records 16 kHz WAV and a Convex action sends it to be written down
word by word with times. Plain code turns those times into pauses, "um"s and restarts,
marks them on a chart of the real loudness, and three animals give an opinion from that
alone; they're never given the truth. Friends open a link, listen, vote, and only then get
the answer. Recordings can be deleted by the speaker and are removed after three days. The
warm-up game went from five rounds to three.

A browser test covers recording, listening, voting, the reveal and deletion on two
devices, with a computer-made voice fed in as the microphone. There was no AssemblyAI key
yet, so stand-in word times took the place of its answer, and films have only run against
stand-ins. Neither is listed as a partner until it has really run (`convex/stand.ts`,
`shared/claims.ts`, `shared/tells.ts`, `shared/jury.ts`, `src/lib/recorder.ts`,
`src/components/Stand.tsx`, `src/components/Statement.tsx`,
`src/components/Polygraph.tsx`, `tests/stand.test.ts`, `tests/stand-rules.test.ts`,
`tests/stand.mjs`).

### 2026-12-26 - 51f1ae8
Put the game online: the server runs on a Convex production deployment, and a GitHub
Actions workflow tests, builds and publishes the site to GitHub Pages. Both browser tests
then passed against the public address. The online server had no AssemblyAI key at that
point, so those runs also used stand-in word times (`.github/workflows/pages.yml`,
`README.md`, `tests/e2e.mjs`, `tests/stand.mjs`).

### 2026-12-26 - bffb1d5
AssemblyAI ran for real for the first time, on the live site. It kept the "um"s, "uh"s,
an "er" and repeated words in test recordings with American, British, Australian and
Indian computer voices, and the server call took about 0.15 seconds in the run that was
measured. It missed one of two deliberate pauses, because word times spread slightly into
the silence around them, so the pause limit now comes from those measurements. All of
these were computer-made voices; a person's voice and a real phone are still to be tested.

Recorded all 36 warm-up lines with AssemblyAI voices. The animals now speak them out loud,
and the drawn mouths follow the loudness of the sound. No films have been made
(`convex/stand.ts`, `shared/tells.ts`, `convex/content/clips.ts`, `public/clips/`,
`src/lib/clips.ts`, `src/components/Interview.tsx`, `scripts/save-clips.mjs`,
`tests/clips.mjs`, `tests/stand-rules.test.ts`).

### 2026-12-27 - 75387f3

A person recorded a statement on the live site for the first time. AssemblyAI caught their
"um" and the 0.7-second pause before it, and the joke lie detector wrongly called their
true claim a lie.

While filming examples on the live site, long names such as "Chewbacca" and "Norway maple"
turned out to be cut off in the claim boxes. The boxes now have room for them down to a
360-pixel-wide phone (`src/components/Stand.tsx`, `src/styles.css`).
