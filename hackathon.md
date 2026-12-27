# Hackathon log

- **Project:** Straight Face
- **Event:** Build Break
- **What it does:** A party game about lying. Players swear out loud, in their own voice, to something about New York that may not be true, and a felt animal says it for them on film. The pauses and "um"s in their voice decide whether the puppet looks calm or panics. Friends watch the film and vote, then a SQL query over New York City open data shows the truth and the puppet reacts on film. A warm-up game has three animals to catch out first.
- **Live app:** https://pavanailabs.github.io/straight-face/
- **Repo:** https://github.com/pavanailabs/straight-face
- **Frontend:** Other (GitHub Pages)
- **Convex deployment:** https://merry-crane-626.convex.cloud
- **Components:** @convex-dev/rate-limiter
- **Partner stack:** convex, assemblyai, hedra
- **Convex features:** schema, indexes, queries, mutations, actions, Node.js actions with an external package, internal functions, scheduled functions, crons, realtime queries, file storage, declared environment variables, registered component
- **Auth:** none
- **AI models:** AssemblyAI universal-3-6-pro (speech to text) and AssemblyAI text-to-speech voices; hedra-avatar (films) and nano-banana-2.1 (puppet pictures), both through the Hedra API
- **Started:** 2026-12-25T10:05:57Z
- **Last updated:** 2026-12-27T15:21:41Z

## Partner evidence

- **Convex:** rooms, players, secret votes, scores and round timing. Every screen subscribes to one live query, scheduled functions close the vote and move on if the host leaves, crons delete old rooms and recordings, and the rate limiter component caps new rooms, recordings and films. Recordings and films sit in file storage, and films and votes appear live on everyone's screens as they arrive. A Node.js action shrinks each film before it's kept (`convex/schema.ts`, `convex/game.ts`, `convex/stand.ts`, `convex/limits.ts`, `convex/crons.ts`, `convex/shrink.ts`, `convex/convex.config.ts`, `src/App.tsx`)
- **AssemblyAI:** writes down each player's recording with a time for every word, "um"s included, which is what the joke lie detector measures. A test sent 192 recordings through it to check that one "um" changes the puppet. Its voices speak all 36 warm-up lines, and read a claim out for players without a microphone (`convex/stand.ts`, `shared/tells.ts`, `convex/measure.ts`, `scripts/um-test.mjs`, `convex/studio.ts`, `convex/convex.config.ts`, `convex/content/cast.ts`, `convex/content/clips.ts`)
- **Hedra:** films every player's statement from their own recording. What AssemblyAI heard decides which puppet the film starts from, calm or panicking. It also filmed the 36 warm-up lines and ten reactions to a verdict, and its image endpoint painted the 15 puppets. The server asks for each price first, refuses to pass a fixed total, waits when Hedra is busy and never orders the same film twice (`convex/studio.ts`, `convex/stand.ts`, `convex/shrink.ts`, `convex/content/cast.ts`, `shared/acting.ts`, `scripts/puppets.mjs`, `convex/content/clips.ts`)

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

### 2026-12-27 - a177cba
Rebuilt the game around film, and Hedra ran for real for the first time. The first screen
tests filmed our flat drawings, calm and panicking, and written stage directions made
almost no difference. What did work was changing the picture the film starts from. So
Hedra's image endpoint turned the drawings into felt puppets, three for each animal: calm,
panicking and caught. The pauses and "um"s in a player's voice now pick the calm or the
panicking one, and the truth is never part of that choice.

Every statement is filmed by itself, friends watch the film and vote, and the marks on the
voice stay hidden until they have. After the verdict the animal reacts on film. All 36
warm-up lines and ten reactions are filmed too.

Two problems turned up. Hedra allows 60 requests a minute, and filming eleven lines at once
went over it, so seven finished films weren't collected. The server now waits and tries
again, and those seven were picked up without paying twice. And a six-second film was 5.8
MB, too much for the free plan and for phones, so a Node.js action runs ffmpeg on each one;
that film came out at 0.34 MB.

Three statements then went through the public site from start to finish, using a
computer-made voice. Each film took 22 to 24 seconds to make. The panicking raccoon was
lying, the calm pigeon was lying too, and the panicking cat was telling the truth
(`convex/stand.ts`, `convex/studio.ts`, `convex/shrink.ts`, `shared/acting.ts`,
`convex/content/cast.ts`, `scripts/puppets.mjs`, `scripts/save-clips.mjs`,
`src/components/Film.tsx`, `src/components/Puppet.tsx`, `src/components/Statement.tsx`,
`tests/film.mjs`, `tests/stand.test.ts`, `tests/studio.test.ts`).

### 2026-12-27 - 2c7d120
Checked the film version on the public site. The game, statement and recorded-line tests
passed there. The game now downloads a film before offering to play it, because an iPhone
may not load a video until it plays, and that version then played in Safari's engine set up
as an iPhone. Measuring all six rounds showed one with a voting card below the edge of a
small phone, so the photographs there are shorter. The film version hasn't been tried on a real phone yet (`src/components/Statement.tsx`,
`src/styles.css`, `tests/clips.mjs`, `tests/stand.test.ts`).

### 2026-12-27 - a0c5857
Scoring a few sample sentences showed that a single "um", or even two, still got the calm
puppet, which wasn't what the game promised. Now any "um", or a pause long enough to hear,
brings out the panicking one, and only a smooth answer keeps it calm (`convex/stand.ts`,
`shared/acting.ts`, `tests/stand.test.ts`).

### 2026-12-27 - e744715
The home page now links to an example statement, so someone who arrives alone can watch a
film, vote and see the verdict before recording anything. Opened it on the public site as a
new visitor and its film played to the end (`src/components/Home.tsx`, `convex/stand.ts`).

### 2026-12-27 - 7947bce
Films cost real money, so a busy day could have used up the budget before a judge tried the
game. Part of it is now set aside for a separate judges' link, with its own daily limit, and
everyone else gets up to five films a day from the rest. Opened that link on the public site,
made a statement, and its film was paid for from the judges' share (`convex/stand.ts`,
`convex/studio.ts`, `convex/limits.ts`, `src/lib/session.ts`, `tests/stand.test.ts`).

### 2026-12-27 - 9b62777
The first try on a real phone showed that nothing said where to speak: two listening games
were played, and the recording one was never found. The first screen now has a microphone on
that button and says what each game asks of you. Recording is three numbered steps with
plainer buttons, every screen has a Help button with how to play and nine questions, and
the microphone message explains what to do when another app has opened the link. The
recording step also opened partly scrolled down, which is fixed. All browser tests passed
on this computer (`src/components/Help.tsx`, `src/components/Choice.tsx`,
`src/components/Home.tsx`, `src/components/Stand.tsx`, `src/styles.css`, `tests/stand.mjs`,
`tests/film.mjs`).

### 2026-12-27 - b2b3800
The game promises that one "um" makes the puppet sweat, and nothing had measured that. Wrote
the test before running it: 12 claims, each said four ways (smoothly, with one "um", with one
0.7-second pause, with one word said twice) by four computer voices with different accents,
192 recordings in all, and the puppet each one should get is fixed in the script. A new
internal function hears a recording exactly as the game does and reports the puppet, without
filming or keeping anything. The unit tests pass. The test itself hasn't been run yet, so
there's no result to report (`convex/measure.ts`, `convex/stand.ts`, `shared/acting.ts`,
`scripts/um-test.mjs`, `tests/stand.test.ts`).

### 2026-12-27 - 49d4362
On a phone, the link to the example statement was small print below the bottom of the first
screen. It's now a full-width button under "Take the stand", so a visitor can watch a film,
vote and see the verdict without a microphone. Checked it in phone-sized and desktop
windows, and the whole-game browser test still passes. The page also describes itself to
readers without JavaScript (`src/components/Home.tsx`, `src/components/Choice.tsx`,
`src/styles.css`, `index.html`).

### 2026-12-27 - facc32a
Ran the "um" test on the live server. Of 192 recordings, 186 got the puppet the game
promises: all 48 said smoothly stayed calm, all 48 with one "um" panicked, 47 of 48 with a
0.7-second pause panicked, and 43 of 48 with a word said twice did. Five misses were
"than, than", which AssemblyAI wrote down once, and one was a pause that left less than
0.35 seconds between the word times. These were computer voices and clean files, so a
person on a phone is still unmeasured.

Also sent one sentence through the live game twice, in the same computer voice, once
smoothly and once with an "um". AssemblyAI heard the "um" and a 0.49-second pause after it,
and Hedra filmed the calm puppet for the first and the panicking one for the second. The
films were ready 31 and 29 seconds after the recordings were sent and cost 8 and 11 cents
(`docs/um-test.md`, `docs/um-test.json`, `docs/same-sentence.gif`, `README.md`).
