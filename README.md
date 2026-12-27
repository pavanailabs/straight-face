# Straight Face

A party game about lying, built for [Build Break](https://buildbreak.sh).

![Five felt puppets in a police line-up, one of them a sweating raccoon in a toupee](public/card.jpg)

**Play it:** https://pavanailabs.github.io/straight-face/

Swear out loud to something about New York that may not be true. A felt raccoon says it for
you on film, in your own voice, and one "um" is enough to make him sweat. Your friends
watch the film and vote. Then a real SQL query over the city's own records exposes you, and
the raccoon takes the verdict badly.

There's also a warm-up: three animals each swear to something, two of them are lying, and
you have to pick the honest one.

## How it works

- **Convex** runs the rooms, votes, timers, recordings and live updates. The answer to a
  claim is only sent to people who have already voted (`convex/stand.ts`, `convex/game.ts`).
- **AssemblyAI** writes each recording down word by word, with times. Plain code turns
  those times into pauses, fillers and restarts (`convex/stand.ts`, `shared/tells.ts`).
  They're really measured, but they don't prove anything: the lie detector is a joke. Its
  voices also play all five animals (`convex/studio.ts`, `convex/content/cast.ts`).
- **Hedra** films every statement. The pauses and "um"s that AssemblyAI heard decide which
  puppet it starts from, calm or panicking, and it makes that puppet say the player's own
  recording. Neither Hedra nor the puppet is ever told whether the claim is true. It also
  filmed all 36 warm-up lines and the ten reactions to a verdict, and painted the puppets
  themselves (`convex/studio.ts`, `convex/stand.ts`, `shared/acting.ts`,
  `scripts/puppets.mjs`).
- **SQLite** runs in each player's browser and settles every claim over saved copies of NYC
  Open Data (`src/lib/sql.ts`, `shared/claims.ts`).

`hackathon.md` is the build log. It says what has really been run and what hasn't.

## Privacy

Recordings are sent to AssemblyAI to be written down, and to Hedra to be filmed. The game
says so before anyone records. Anyone with a statement's link can watch it. The game's
copies are deleted after three days, or when the speaker deletes them.

## Run it

Needs Node 24.

```
npm install
npx convex dev                            # in one terminal
npm run dev                               # in another
npx convex env set ASSEMBLYAI_API_KEY     # asks for the key, for recordings
npx convex env set HEDRA_API_KEY          # asks for the key, for films
npx convex env set PLAYER_FILMS on        # films cost money, so they're off until you say so
```

A film costs about 2.6 cents a second. The server stops ordering them at a fixed total, and
at 5 a day. Part of the total is set aside for judges, whose link ends in `#/judges`. Without a film, a photograph of the puppet speaks instead.

`npm test` runs the rules and server tests, and `npm run check:rounds` runs every claim's
query against the data.

## Data

Saved copies of public datasets from [NYC Open Data](https://opendata.cityofnewyork.us/):
dog licensing, restaurant inspections, 311 complaints, street trees and the Central Park
squirrel census. Each file in `public/data/` names its source and the day it was saved.
