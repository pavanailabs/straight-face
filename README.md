# Straight Face

A party game about lying, built for [Build Break](https://buildbreak.sh).

Swear out loud to something about New York that may not be true. A cartoon raccoon says it
for you, in your own voice. A joke lie detector marks your pauses and "um"s, your friends
vote from a link, and then a real SQL query over the city's own records exposes you.

There's also a warm-up: three animals each swear to something, two of them are lying, and
you have to pick the honest one.

## How it works

- **Convex** runs the rooms, votes, timers, recordings and live updates. The answer to a
  claim is only sent to people who have already voted (`convex/stand.ts`, `convex/game.ts`).
- **AssemblyAI** writes each recording down word by word, with times. Plain code turns
  those times into pauses, fillers and restarts (`convex/stand.ts`, `shared/tells.ts`).
  They're really measured, but they don't prove anything: the lie detector is a joke. Its
  voices also play all five animals (`convex/studio.ts`, `convex/content/cast.ts`).
- **SQLite** runs in each player's browser and settles every claim over saved copies of NYC
  Open Data (`src/lib/sql.ts`, `shared/claims.ts`).

`hackathon.md` is the build log. It says what has really been run and what hasn't.

## Privacy

Recordings are sent to AssemblyAI to be written down. Anyone with a statement's link can
hear it. The game's copy is deleted after three days, or when the speaker deletes it.

## Run it

Needs Node 24.

```
npm install
npx convex dev                            # in one terminal
npm run dev                               # in another
npx convex env set ASSEMBLYAI_API_KEY     # asks for the key, for recordings
```

`npm test` runs the rules and server tests, and `npm run check:rounds` runs every claim's
query against the data.

## Data

Saved copies of public datasets from [NYC Open Data](https://opendata.cityofnewyork.us/):
dog licensing, restaurant inspections, 311 complaints, street trees and the Central Park
squirrel census. Each file in `public/data/` names its source and the day it was saved.
