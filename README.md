# Straight Face

**Lie to your friends in your own voice, with a raccoon's face.**

![Fifteen seconds from the game's video. A claim appears: "New York has more dogs called Fido than Kevin", true or not. A felt raccoon in a suit says it on film while a microphone trace runs underneath. The word "um" appears in red, the trace turns red and the raccoon starts to sweat. Three friends vote true or lie. Then a SQL query runs and two bars grow for Fido and Kevin.](docs/hero.gif)

You swear out loud to something about New York that may not be true. A felt raccoon says it for you on film, in your own voice, and one "um" is enough to make him sweat. Your friends watch the film and vote. Then a SQL query over the city's own records exposes you, and the raccoon takes the verdict badly.

**[Play it](https://pavanailabs.github.io/straight-face/)** · [Watch the 64-second video](https://youtu.be/0P8X9rLEDh8) · [The "um" test](docs/um-test.md) · [Build log](hackathon.md) · [How it's built](#how-it-is-built)

Built in week 2 of [Build Break](https://buildbreak.sh), on [Convex](https://www.convex.dev), [AssemblyAI](https://www.assemblyai.com) and [Hedra](https://www.hedra.com). It's free and there's no sign-up.

## The same sentence, twice

![Two films side by side of the same felt raccoon saying the same sentence. On the left, "New York has more dogs called Fido than Kevin", said smoothly: a calm raccoon with a neat toupee and moustache, and a row of evenly spaced blocks for the words AssemblyAI heard. On the right, "New York has more dogs called, um, Fido than Kevin": a sweating raccoon with wide eyes, a ruffled toupee and a moustache coming unstuck. Its row of blocks has one red block for the "um" and a gap marked 0.5 seconds after it.](docs/same-sentence.gif)

The live game made both films on 27 December 2026. It's the same claim in the same computer voice, sent through the same public function a player's browser calls. The only difference is one "um".

| | Said smoothly | Said with one "um" |
| --- | --- | --- |
| What AssemblyAI heard | New York has more dogs called Fido than Kevin. | New York has more dogs called, um, Fido than Kevin. |
| What the game's rules marked | nothing | the "um", and a 0.49-second pause after it |
| Wobble, from 0 to 100 | 8, where everyone starts | 44 |
| The puppet Hedra filmed | calm | panicking |
| From sending the recording to a finished film | 31 seconds | 29 seconds |
| What the film cost | 8 cents | 11 cents |

Neither run was told whether the claim is true. What changed between them is the picture the film starts from and the stage directions sent with it, and the "um" chose both.

## One "um" is enough, measured

The game promises that one "um" brings out the panicking puppet, and that only a smooth answer keeps the calm one. A pause you can hear, or a word said twice, should do the same. So the promise was tested: 12 claims, each said four ways, by four computer voices with different accents. That's 192 recordings. The puppet each one should get was [committed](https://github.com/pavanailabs/straight-face/commit/b2b3800) before any of them was sent.

Each recording took the same two steps as a player's. AssemblyAI wrote it down with a time for every word, and the game's own rules picked the puppet.

| How it was said | Recordings | Got the puppet the game promises |
| --- | ---: | ---: |
| Smoothly | 48 | 48 |
| With one "um" | 48 | 48 |
| With one 0.7-second pause | 48 | 47 |
| With one word said twice | 48 | 43 |
| **All of them** | **192** | **186** |

The six misses:

- **Five were "than, than".** AssemblyAI wrote the word down once, so the game had nothing to mark. Every "more, more" was caught, 24 of 24.
- **One was a pause.** The word times left less than 0.35 seconds between the two words, which is the game's limit. Two more pauses only just made it, with a score of 25, exactly where the panicking puppet starts.

These were computer voices and clean files. People mumble and phones add noise, and neither was measured. [Every recording, and what was heard](docs/um-test.md) · [The test](scripts/um-test.mjs)

## Try it in a minute, without a microphone

1. Open [the game](https://pavanailabs.github.io/straight-face/) and tap **Watch an example first**.
2. Watch the raccoon swear that New York has more dogs called Batman than Chewbacca.
3. Vote: true, or a lie?
4. The query runs on your own device, the bars grow, and the raccoon reacts to the verdict on film.

Then tap **Take the stand** and say your own. If you'd rather not speak, **Let Doug read it out** on the recording screen does the same round in the raccoon's voice.

## The short version

- **You lie in your own voice.** The film is your recording, word for word, coming out of a puppet.
- **How you say it decides how he acts.** AssemblyAI writes down every word with its time, "um"s included. One "um", or one pause you can hear, and Hedra films the panicking puppet instead of the calm one. In a test of 192 recordings, 186 got the puppet the game promises.
- **The puppet is never told the truth.** It only follows your voice. So a nervous honest person looks guilty and a smooth liar gets away with it, which is the game.
- **Nobody has to be the judge.** Every claim is "more of this than of that", and one SQL query over New York City's open data settles it, in SQLite, in each player's own browser.
- **Friends see it live.** The film, and then each vote, appear on everyone's screen as they arrive. The answer is only sent to people who have already voted.
- **It can't run up a bill.** Films cost real money, so the server asks each one's price first and stops at a fixed total, with a share kept back for judges.
- **There's a warm-up game too.** Three animals swear to something, two are lying, and you pick the honest one. All 36 of their lines are on film.

## What each partner does

| Partner | What it does in Straight Face | Where to look |
| --- | --- | --- |
| [Convex](https://www.convex.dev) | The whole server: rooms, secret votes, timers, recordings and films. Every screen is a live query, so a film or a vote shows up on a friend's phone the moment it's saved. The answer to a claim is only sent to people who have voted. Scheduled functions close a vote on time and move a game on if the host leaves. Crons delete old rooms and recordings. File storage holds the recordings and films, a Node.js action runs ffmpeg to shrink each film, and the rate limiter component caps new rooms, recordings and films. | [convex/stand.ts](convex/stand.ts), [convex/game.ts](convex/game.ts), [convex/studio.ts](convex/studio.ts), [convex/shrink.ts](convex/shrink.ts), [convex/limits.ts](convex/limits.ts), [convex/crons.ts](convex/crons.ts), [convex/schema.ts](convex/schema.ts), [convex/convex.config.ts](convex/convex.config.ts), [src/App.tsx](src/App.tsx) |
| [AssemblyAI](https://www.assemblyai.com) | The ears. It writes down each recording with a time for every word (`sync.assemblyai.com`), and is asked to keep every "um", "uh", stutter and repeated word. Plain code turns those times into pauses, fillers and restarts, and nothing else decides how the puppet acts. Its voices (`tts.us.assemblyai.com`) also speak all 36 warm-up lines, and read a claim out for a player with no microphone. | `transcribe` in [convex/stand.ts](convex/stand.ts), [shared/tells.ts](shared/tells.ts), `speak` in [convex/studio.ts](convex/studio.ts), [convex/content/cast.ts](convex/content/cast.ts) |
| [Hedra](https://www.hedra.com) | The camera. It films every statement (`api.hedra.com`): the puppet your voice picked says your own recording. It also filmed the 36 warm-up lines and ten reactions to a verdict, and its image endpoint turned our flat drawings into the 15 felt puppets. | [convex/studio.ts](convex/studio.ts), `startFilm` in [convex/stand.ts](convex/stand.ts), [shared/acting.ts](shared/acting.ts), [scripts/puppets.mjs](scripts/puppets.mjs) |

The keys are declared in [convex/convex.config.ts](convex/convex.config.ts) as `ASSEMBLYAI_API_KEY` and `HEDRA_API_KEY`, and only the server reads them. The pages are React and Vite, on GitHub Pages.

## The puppet follows your voice, not the truth

Every animal has three faces. Hedra's image endpoint made them from our drawings ([scripts/puppets.mjs](scripts/puppets.mjs)).

| Calm | Panicking | Caught |
| :---: | :---: | :---: |
| <img src="public/puppets/doug-calm.jpg" width="240" alt="Doug the raccoon as a felt puppet in a suit, neat toupee and moustache, looking straight at the camera."> | <img src="public/puppets/doug-cracking.jpg" width="240" alt="The same puppet with wide eyes looking sideways, beads of sweat, the toupee ruffled and the moustache starting to peel off."> | <img src="public/puppets/doug-caught.jpg" width="240" alt="The same puppet looking down in shame, the toupee slid over one ear and the moustache hanging off."> |
| You said it smoothly | You said "um", stopped to think, or said a word twice | The records say you lied |

The first two are chosen by how you spoke. Only the third knows the answer, and it's only shown after the vote.

![Two verdict screens from the game. On the left, a calm pigeon is stamped Liar: Karen 19, Steve 99. Calm, and lying. On the right, an orange cat is stamped Honest: Irish 198, Greek 146. Under her film, the words "than", "um" and "Greek" are marked in red, and a chart of her voice has marks at a 0.7 second pause, an "um" and a 0.5 second pause. Panicking, and honest.](docs/verdicts.jpg)

Two statements from the game. On the left there wasn't one hesitation, so the pigeon stayed calm, and the claim was a lie. On the right there was an "um" and two pauses, so the cat panicked, and the claim was true. The chart under each film shows the real loudness of the recording, with a mark at each thing AssemblyAI's word times gave away.

The lie detector is a joke, and the game says so. The pauses and "um"s are really measured. They don't prove anything.

## How it is built

![How the parts talk to each other. The speaker's phone sends a recording to Convex. Convex sends it to AssemblyAI and gets back every word with its time. Convex picks the calm or the panicking puppet and sends its picture and the recording to Hedra, which sends back a film. Friends' phones get the film and the votes live from Convex, send a vote, and only then get the answer. SQLite in each browser checks the claim against saved copies of NYC Open Data.](docs/how-it-fits.svg)

### When you take the stand

1. **You pick two names.** "New York has more dogs called Fido than Kevin." A query on your own device tells you, and nobody else, whether that's true ([shared/claims.ts](shared/claims.ts), [src/lib/sql.ts](src/lib/sql.ts)).
2. **You say it.** The browser records up to ten seconds and hands it to a Convex action, which checks its size before keeping it in file storage ([src/lib/recorder.ts](src/lib/recorder.ts), `testify` in [convex/stand.ts](convex/stand.ts)).
3. **AssemblyAI writes it down.** Another action sends the recording off and saves every word with its start and end time (`listen`).
4. **Plain code reads the times.** A silence of 0.35 seconds or more between two words is a pause. "Um" and "uh" are fillers. A word said twice is a restart. Leaving out one of the two names is a dodge. Together they make one number from 0 to 100 ([shared/tells.ts](shared/tells.ts)).
5. **The number picks the puppet.** Under 25 is calm. Anything else is panicking ([shared/acting.ts](shared/acting.ts)).
6. **Hedra films it.** The server uploads the puppet's picture and your recording, asks the price, sets the money aside, orders the film, and looks in on it every five seconds. A Node.js action then shrinks the film with ffmpeg before it's kept ([convex/studio.ts](convex/studio.ts), [convex/shrink.ts](convex/shrink.ts)).
7. **It appears by itself.** Your page is subscribed to your statement, so there's nothing to refresh.

### When a friend opens your link

1. They watch the film and vote. It's one vote each, and you can't judge yourself (`judge` in [convex/stand.ts](convex/stand.ts)).
2. Only then does the server send them the answer. Before the vote it isn't in anything their browser receives, and a test checks that ([tests/stand.test.ts](tests/stand.test.ts)).
3. Their own browser runs the query over the saved city data and draws the two numbers as bars. They can read the SQL.
4. The puppet reacts on film, and the marks on your voice are shown.
5. The game keeps a running score of people against the joke lie detector, and shows it once each has judged ten statements.

### What keeps it from running up a bill

A film costs about 13 cents, and there are no accounts, so the server is strict ([convex/studio.ts](convex/studio.ts), [convex/limits.ts](convex/limits.ts)):

- It asks Hedra for each film's price before ordering, and refuses any order that would take the total past $19.
- Players' films get $10.50 of that. $5.50 of it is kept back for people who arrive through the judges' link, so a busy day can't leave a judge with no film.
- Everyone else shares five films a day, and one browser gets three.
- A film is never ordered twice. If Hedra says it's busy, the server waits and asks again, and a film that was paid for but never collected can be picked up later without paying again.
- When there's no film to be had, a photograph of the puppet speaks in your voice instead, and the game only promises a film when it can make one.

## What was hard

**Telling Hedra how to act did almost nothing.** Our first films started from flat drawings, with written directions: be calm for one, panic for the other. Here is the same recording filmed both ways.

![Five moments from two films of the same recording, one above the other. In the top row a drawn raccoon was directed to be calm. In the bottom row the same drawing was directed to panic. The two rows look the same.](docs/told-to-panic.jpg)

The top row was told to be calm and the bottom row was told to panic. We couldn't tell them apart either. What did work was changing the picture a film starts from. So every animal got a calm puppet and a panicking one, and your voice picks between them.

**Films arrived too big for a phone.** A six-second film from Hedra was 5.8 MB. A Node.js action on Convex now runs ffmpeg on each one before it's kept, and that film came out at 0.34 MB ([convex/shrink.ts](convex/shrink.ts)).

**Eleven films at once was too many.** Hedra allows 60 requests a minute. Filming eleven lines together went over it, and seven finished films were never collected. The server now spaces its orders, waits when it's told to, and picked those seven up without paying twice.

**An iPhone may not load a video until it plays.** The game now downloads a film before it offers the play button.

**Word times spread into the silence around them.** In test recordings a real half-second pause left a gap of about 0.4 seconds between two words, and flowing speech left about 0.01. The pause limit, 0.35 seconds, comes from those measurements.

**The first person to try it on a phone never found where to speak.** They played both listening games and missed the recording one. The first screen now has a microphone on that button, recording is three numbered steps, and every screen has a Help button.

## What has really been run

All of this is from the live server and the build log, as of 27 December 2026.

| | |
| --- | --- |
| Statements filmed by the live game | 10, each ready 22 to 29 seconds after it was ordered |
| What one of those films cost | 13 cents on average |
| Warm-up lines and reactions on film | 46 |
| Puppets painted | 15, about 8 cents each |
| Paid to Hedra for everything | $9.32 |
| The "um" test | 186 of 192 recordings got the puppet the game promises ([results](docs/um-test.md)) |
| Tests | 68, with pretend partners (`npm test`) |
| Claims in the warm-up game checked against the data | 18 queries, 6 of 6 rounds pass (`npm run check:rounds`) |
| Browser tests | 4: a whole game alone and with two players, a statement from recording to verdict, a film's whole journey, and the recorded lines |

`hackathon.md` has the day-by-day account, including what went wrong.

## What it can't do yet

- **The "um" test used computer voices and clean files.** People are messier than that, and a noisy room or a cheap microphone hasn't been measured at all.
- **A word said twice is the weakest tell.** 5 of 48 were written down only once, so the puppet stayed calm.
- **It has been tried on very few real phones.** Most phones and browsers are covered only by browser tests in phone-sized windows on a computer.
- **Films are rationed.** A few a day, for the reasons above. After that the photograph speaks.
- **Three topics, one shape of claim.** Dog names, restaurants and street trees, always "more of this than of that".
- **English only.**
- **No accounts.** Your browser keeps a random key that proves a statement is yours. Clear your browser data and you can't delete it yourself, though it's still deleted after three days.
- **The answers can be looked up.** The data is public and so is this code.

## Privacy

Recordings are sent to AssemblyAI to be written down, and to Hedra to be filmed. The game says so before anyone records. Anyone with a statement's link can watch it. The game's copies are deleted after three days, or when the speaker deletes them.

## Run it yourself

You need Node 24.

```
npm install
npx convex dev                            # in one terminal
npm run dev                               # in another
npx convex env set ASSEMBLYAI_API_KEY     # asks for the key, for recordings
npx convex env set HEDRA_API_KEY          # asks for the key, for films
npx convex env set PLAYER_FILMS on        # films cost money, so they're off until you say so
```

With no keys the warm-up game still runs. With only the AssemblyAI key you can take the stand, and a photograph of the puppet speaks.

Checks:

```
npm test                  # the rules and the server, with pretend partners
npm run check:rounds      # every warm-up claim's query, against the data
npm run build             # type-checks, then builds the site
```

The browser tests in [tests](tests) each say at the top what they need running.

## Data

Saved copies of public datasets from [NYC Open Data](https://opendata.cityofnewyork.us/): dog licensing, restaurant inspections, 311 complaints, street trees and the Central Park squirrel census. Each file in `public/data/` names its source and the day it was saved.
