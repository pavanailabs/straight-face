# Hackathon log

- **Project:** Straight Face
- **Event:** Build Break
- **What it does:** A party game where three cartoon New Yorkers each swear something is true and two are lying; players vote on their own phones, then a real SQL query over New York City open data shows who was honest.
- **Live app:** not deployed
- **Repo:** none
- **Frontend:** not deployed
- **Convex deployment:** not deployed
- **Components:** @convex-dev/rate-limiter
- **Partner stack:** convex
- **Convex features:** schema, indexes, queries, mutations, actions, internal functions, scheduled functions, crons, realtime queries, file storage, declared environment variables, registered component
- **Auth:** none
- **AI models:** none
- **Started:** 2026-12-25T10:05:57Z
- **Last updated:** 2026-12-26T13:57:01Z

## Partner evidence

- **Convex:** rooms, players, secret votes, scores and round timing. Every screen subscribes to one live query, scheduled functions close the vote and move on if the host leaves, a cron deletes old rooms, and the rate limiter component caps new rooms (`convex/schema.ts`, `convex/game.ts`, `convex/limits.ts`, `convex/crons.ts`, `convex/convex.config.ts`, `src/App.tsx`)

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
