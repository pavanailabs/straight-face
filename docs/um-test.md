# The “um” test

The game promises that one “um” is enough to bring out the panicking puppet, and that only a
smooth answer keeps the calm one. A pause you can hear, or a word said twice, should do the same
as an “um”. This is that promise, measured.

Run on 2026-12-27 with `node scripts/um-test.mjs`. This file is written by that script.

## What was done

- 12 claims a player could make, 4 from each topic, were each recorded 4 ways: smoothly, with one “um”, with one 0.7-second pause, and with one word said twice.
- Each was recorded in 4 computer voices that come with a Mac: Samantha (American), Daniel (British), Karen (Australian), Rishi (Indian). That makes 192 recordings, 13 minutes of sound in all.
- Every recording went through the same two steps as a player's. AssemblyAI wrote it down with a time for every word, and the game's own rules picked the puppet (`convex/measure.ts`, which calls the same code as `convex/stand.ts`).
- The list of recordings, and the puppet each one should get, was committed before any of them was sent.

## Result

| How it was said | Recordings | Calm puppet | Panicking puppet | As promised |
| --- | ---: | ---: | ---: | ---: |
| Said smoothly | 48 | 48 | 0 | 48 of 48 |
| With one “um” | 48 | 0 | 48 | 48 of 48 |
| With one 0.7-second pause | 48 | 1 | 47 | 47 of 48 |
| With one repeated word | 48 | 5 | 43 | 43 of 48 |

6 of 192 recordings got the other puppet:

- Samantha, repeat: “New York has more dogs called Batman than, than Chewbacca.” was heard as “New York has more dogs called Batman than Chewbacca.”. Marks: none. Score 8, so the calm puppet.
- Daniel, repeat: “New York has more dogs called Batman than, than Chewbacca.” was heard as “New York has more dogs called Batman than Chewbacca.”. Marks: none. Score 8, so the calm puppet.
- Karen, repeat: “New York has more dogs called Batman than, than Chewbacca.” was heard as “New York has more dogs called Batman than Chewbacca.”. Marks: none. Score 8, so the calm puppet.
- Karen, pause: “New York has more dogs called Elvis [0.7 s of silence] than Gary.” was heard as “New York has more dogs called Elvis than Gary.”. Marks: none. Score 8, so the calm puppet.
- Karen, repeat: “New York’s streets have more red maple trees than, than pin oak trees.” was heard as “New York's streets have more red maple trees than pin oak trees.”. Marks: none. Score 8, so the calm puppet.
- Karen, repeat: “New York’s streets have more American elm trees than, than willow oak trees.” was heard as “New York's streets have more American elm trees than willow oak trees.”. Marks: none. Score 8, so the calm puppet.

## What this does and doesn't show

- **These are computer voices, not people.** They say “um” cleanly and pause for exactly as long as they're told. A person mumbles, trails off and stops for breath, and none of that was measured here.
- **The sound never went through a phone's microphone.** Each recording was a clean file sent straight to the server.
- **The pause limit was set earlier from recordings in these same four voices** (see the 26 December entry in `hackathon.md`), so the pause row is the least surprising of the three.
- **It is one run.** AssemblyAI may hear the same file differently another day.
- **A panicking puppet is not a lie.** The puppet follows how a claim was said and never whether it is true. That is the joke.

## Every recording

The score is the game's 0 to 100 measure of how shaky a recording was. Under 25 gets the calm puppet.

| # | Voice | What was said | What AssemblyAI heard | Marks | Score | Puppet | As promised |
| ---: | --- | --- | --- | --- | ---: | --- | :---: |
| 1 | Samantha | New York has more dogs called Kevin than Fido. | New York has more dogs called Kevin than Fido. | none | 8 | calm | yes |
| 2 | Samantha | New York has more, um, dogs called Kevin than Fido. | New York has more, um, dogs called Kevin than Fido. | filler | 28 | panicking | yes |
| 3 | Samantha | New York has more [0.7 s of silence] dogs called Kevin than Fido. | New York has more dogs called Kevin than Fido. | pause | 33 | panicking | yes |
| 4 | Samantha | New York has more, more dogs called Kevin than Fido. | New York has more, more dogs called Kevin than Fido. | restart | 28 | panicking | yes |
| 5 | Daniel | New York has more dogs called Kevin than Fido. | New York has more dogs called Kevin than Fido. | none | 8 | calm | yes |
| 6 | Daniel | New York has more, um, dogs called Kevin than Fido. | New York has more, um, dogs called Kevin than Fido. | filler | 28 | panicking | yes |
| 7 | Daniel | New York has more [0.7 s of silence] dogs called Kevin than Fido. | New York has more dogs called Kevin than Fido. | pause | 31 | panicking | yes |
| 8 | Daniel | New York has more, more dogs called Kevin than Fido. | New York has more, more dogs called Kevin than Fido. | restart | 28 | panicking | yes |
| 9 | Karen | New York has more dogs called Kevin than Fido. | New York has more dogs called Kevin than Fido. | none | 8 | calm | yes |
| 10 | Karen | New York has more, um, dogs called Kevin than Fido. | New York has more, um, dogs called Kevin than Fido. | filler | 28 | panicking | yes |
| 11 | Karen | New York has more [0.7 s of silence] dogs called Kevin than Fido. | New York has more dogs called Kevin than Fido. | pause | 28 | panicking | yes |
| 12 | Karen | New York has more, more dogs called Kevin than Fido. | New York has more, more dogs called Kevin than Fido. | restart | 28 | panicking | yes |
| 13 | Rishi | New York has more dogs called Kevin than Fido. | New York has more dogs called Kevin than Fido. | none | 8 | calm | yes |
| 14 | Rishi | New York has more, um, dogs called Kevin than Fido. | New York has more, um, dogs called Kevin than Fido. | filler | 28 | panicking | yes |
| 15 | Rishi | New York has more [0.7 s of silence] dogs called Kevin than Fido. | New York has more dogs called Kevin than Fido. | pause | 37 | panicking | yes |
| 16 | Rishi | New York has more, more dogs called Kevin than Fido. | New York has more, more dogs called Kevin than Fido. | restart | 28 | panicking | yes |
| 17 | Samantha | New York has more dogs called Batman than Chewbacca. | New York has more dogs called Batman than Chewbacca. | none | 8 | calm | yes |
| 18 | Samantha | New York has more dogs called Batman, um, than Chewbacca. | New York has more dogs called Batman, um, than Chewbacca. | filler | 28 | panicking | yes |
| 19 | Samantha | New York has more dogs called Batman [0.7 s of silence] than Chewbacca. | New York has more dogs called Batman than Chewbacca. | pause | 34 | panicking | yes |
| 20 | Samantha | New York has more dogs called Batman than, than Chewbacca. | New York has more dogs called Batman than Chewbacca. | none | 8 | calm | **no** |
| 21 | Daniel | New York has more dogs called Batman than Chewbacca. | New York has more dogs called Batman than Chewbacca. | none | 8 | calm | yes |
| 22 | Daniel | New York has more dogs called Batman, um, than Chewbacca. | New York has more dogs called Batman, um, than Chewbacca. | filler | 28 | panicking | yes |
| 23 | Daniel | New York has more dogs called Batman [0.7 s of silence] than Chewbacca. | New York has more dogs called Batman than Chewbacca. | pause | 31 | panicking | yes |
| 24 | Daniel | New York has more dogs called Batman than, than Chewbacca. | New York has more dogs called Batman than Chewbacca. | none | 8 | calm | **no** |
| 25 | Karen | New York has more dogs called Batman than Chewbacca. | New York has more dogs called Batman than Chewbacca. | none | 8 | calm | yes |
| 26 | Karen | New York has more dogs called Batman, um, than Chewbacca. | New York has more dogs called Batman, um, than Chewbacca. | filler | 28 | panicking | yes |
| 27 | Karen | New York has more dogs called Batman [0.7 s of silence] than Chewbacca. | New York has more dogs called Batman than Chewbacca. | pause | 30 | panicking | yes |
| 28 | Karen | New York has more dogs called Batman than, than Chewbacca. | New York has more dogs called Batman than Chewbacca. | none | 8 | calm | **no** |
| 29 | Rishi | New York has more dogs called Batman than Chewbacca. | New York has more dogs called Batman than Chewbacca. | none | 8 | calm | yes |
| 30 | Rishi | New York has more dogs called Batman, um, than Chewbacca. | New York has more dogs called Batman, um, than Chewbacca. | filler | 28 | panicking | yes |
| 31 | Rishi | New York has more dogs called Batman [0.7 s of silence] than Chewbacca. | New York has more dogs called Batman than Chewbacca. | pause | 31 | panicking | yes |
| 32 | Rishi | New York has more dogs called Batman than, than Chewbacca. | New York has more dogs called Batman than, than Chewbacca. | restart | 28 | panicking | yes |
| 33 | Samantha | New York has more dogs called Pickles than Waffles. | New York has more dogs called Pickles than Waffles. | none | 8 | calm | yes |
| 34 | Samantha | New York has more, um, dogs called Pickles than Waffles. | New York has more, um, dogs called Pickles than waffles. | filler | 28 | panicking | yes |
| 35 | Samantha | New York has more [0.7 s of silence] dogs called Pickles than Waffles. | New York has more dogs called Pickles than Waffles. | pause | 33 | panicking | yes |
| 36 | Samantha | New York has more, more dogs called Pickles than Waffles. | New York has more, more dogs called Pickles than Waffles. | restart | 28 | panicking | yes |
| 37 | Daniel | New York has more dogs called Pickles than Waffles. | New York has more dogs called Pickles than Waffles. | none | 8 | calm | yes |
| 38 | Daniel | New York has more, um, dogs called Pickles than Waffles. | New York has more, um, dogs called Pickles than Waffles. | filler | 28 | panicking | yes |
| 39 | Daniel | New York has more [0.7 s of silence] dogs called Pickles than Waffles. | New York has more dogs called Pickles than Waffles. | pause | 31 | panicking | yes |
| 40 | Daniel | New York has more, more dogs called Pickles than Waffles. | New York has more, more dogs called Pickles than Waffles. | restart | 28 | panicking | yes |
| 41 | Karen | New York has more dogs called Pickles than Waffles. | New York has more dogs called Pickles than Waffles. | none | 8 | calm | yes |
| 42 | Karen | New York has more, um, dogs called Pickles than Waffles. | New York has more, um, dogs called Pickles than Waffles. | filler | 28 | panicking | yes |
| 43 | Karen | New York has more [0.7 s of silence] dogs called Pickles than Waffles. | New York has more dogs called Pickles than Waffles. | pause | 28 | panicking | yes |
| 44 | Karen | New York has more, more dogs called Pickles than Waffles. | New York has more, more dogs called Pickles than Waffles. | restart | 28 | panicking | yes |
| 45 | Rishi | New York has more dogs called Pickles than Waffles. | New York has more dogs called Pickles than Waffles. | none | 8 | calm | yes |
| 46 | Rishi | New York has more, um, dogs called Pickles than Waffles. | New York has more, um, dogs called Pickles than Waffles. | filler | 28 | panicking | yes |
| 47 | Rishi | New York has more [0.7 s of silence] dogs called Pickles than Waffles. | New York has more dogs called Pickles than Waffles. | pause | 37 | panicking | yes |
| 48 | Rishi | New York has more, more dogs called Pickles than Waffles. | New York has more, more dogs called Pickles than Waffles. | restart | 28 | panicking | yes |
| 49 | Samantha | New York has more dogs called Elvis than Gary. | New York has more dogs called Elvis than Gary. | none | 8 | calm | yes |
| 50 | Samantha | New York has more dogs called Elvis, um, than Gary. | New York has more dogs called Elvis, um, than Gary. | filler | 28 | panicking | yes |
| 51 | Samantha | New York has more dogs called Elvis [0.7 s of silence] than Gary. | New York has more dogs called Elvis than Gary. | pause | 33 | panicking | yes |
| 52 | Samantha | New York has more dogs called Elvis than, than Gary. | New York has more dogs called Elvis than, than Gary. | restart | 28 | panicking | yes |
| 53 | Daniel | New York has more dogs called Elvis than Gary. | New York has more dogs called Elvis than Gary. | none | 8 | calm | yes |
| 54 | Daniel | New York has more dogs called Elvis, um, than Gary. | New York has more dogs called Elvis, um, than Gary. | filler | 28 | panicking | yes |
| 55 | Daniel | New York has more dogs called Elvis [0.7 s of silence] than Gary. | New York has more dogs called Elvis than Gary. | pause | 31 | panicking | yes |
| 56 | Daniel | New York has more dogs called Elvis than, than Gary. | New York has more dogs called Elvis than, than Gary. | restart | 28 | panicking | yes |
| 57 | Karen | New York has more dogs called Elvis than Gary. | New York has more dogs called Elvis than Gary. | none | 8 | calm | yes |
| 58 | Karen | New York has more dogs called Elvis, um, than Gary. | New York has more dogs called Elvis, um, than Gary. | filler | 28 | panicking | yes |
| 59 | Karen | New York has more dogs called Elvis [0.7 s of silence] than Gary. | New York has more dogs called Elvis than Gary. | none | 8 | calm | **no** |
| 60 | Karen | New York has more dogs called Elvis than, than Gary. | New York has more dogs called Elvis than, than Gary. | restart | 28 | panicking | yes |
| 61 | Rishi | New York has more dogs called Elvis than Gary. | New York has more dogs called Elvis than Gary. | none | 8 | calm | yes |
| 62 | Rishi | New York has more dogs called Elvis, um, than Gary. | New York has more dogs called Elvis, um, than Gary. | filler | 28 | panicking | yes |
| 63 | Rishi | New York has more dogs called Elvis [0.7 s of silence] than Gary. | New York has more dogs called Elvis than Gary. | pause | 33 | panicking | yes |
| 64 | Rishi | New York has more dogs called Elvis than, than Gary. | New York has more dogs called Elvis than, than Gary. | restart | 28 | panicking | yes |
| 65 | Samantha | New York has more Thai restaurants than Mexican ones. | New York has more Thai restaurants than Mexican ones. | none | 8 | calm | yes |
| 66 | Samantha | New York has more, um, Thai restaurants than Mexican ones. | New York has more, um, Thai restaurants than Mexican ones. | filler | 28 | panicking | yes |
| 67 | Samantha | New York has more [0.7 s of silence] Thai restaurants than Mexican ones. | New York has more Thai restaurants than Mexican ones. | pause | 33 | panicking | yes |
| 68 | Samantha | New York has more, more Thai restaurants than Mexican ones. | New York has more, more Thai restaurants than Mexican ones. | restart | 28 | panicking | yes |
| 69 | Daniel | New York has more Thai restaurants than Mexican ones. | New York has more Thai restaurants than Mexican ones. | none | 8 | calm | yes |
| 70 | Daniel | New York has more, um, Thai restaurants than Mexican ones. | New York has more, um, Thai restaurants than Mexican ones. | filler | 28 | panicking | yes |
| 71 | Daniel | New York has more [0.7 s of silence] Thai restaurants than Mexican ones. | New York has more Thai restaurants than Mexican ones. | pause | 31 | panicking | yes |
| 72 | Daniel | New York has more, more Thai restaurants than Mexican ones. | New York has more, more Thai restaurants than Mexican ones. | restart | 28 | panicking | yes |
| 73 | Karen | New York has more Thai restaurants than Mexican ones. | New York has more Thai restaurants than Mexican ones. | none | 8 | calm | yes |
| 74 | Karen | New York has more, um, Thai restaurants than Mexican ones. | New York has more, um, Thai restaurants than Mexican ones. | filler | 28 | panicking | yes |
| 75 | Karen | New York has more [0.7 s of silence] Thai restaurants than Mexican ones. | New York has more Thai restaurants than Mexican ones. | pause | 28 | panicking | yes |
| 76 | Karen | New York has more, more Thai restaurants than Mexican ones. | New York has more, more Thai restaurants than Mexican ones. | restart | 28 | panicking | yes |
| 77 | Rishi | New York has more Thai restaurants than Mexican ones. | New York has more Thai restaurants than Mexican ones. | none | 8 | calm | yes |
| 78 | Rishi | New York has more, um, Thai restaurants than Mexican ones. | New York has more, um, Thai restaurants than Mexican ones. | filler | 28 | panicking | yes |
| 79 | Rishi | New York has more [0.7 s of silence] Thai restaurants than Mexican ones. | New York has more Thai restaurants than Mexican ones. | pause | 34 | panicking | yes |
| 80 | Rishi | New York has more, more Thai restaurants than Mexican ones. | New York has more, more Thai restaurants than Mexican ones. | restart | 28 | panicking | yes |
| 81 | Samantha | New York has more Italian restaurants than Chinese ones. | New York has more Italian restaurants than Chinese ones. | none | 8 | calm | yes |
| 82 | Samantha | New York has more Italian restaurants, um, than Chinese ones. | New York has more Italian restaurants, um, than Chinese ones. | filler | 28 | panicking | yes |
| 83 | Samantha | New York has more Italian restaurants [0.7 s of silence] than Chinese ones. | New York has more Italian restaurants than Chinese ones. | pause | 34 | panicking | yes |
| 84 | Samantha | New York has more Italian restaurants than, than Chinese ones. | New York has more Italian restaurants than, than Chinese ones. | restart | 28 | panicking | yes |
| 85 | Daniel | New York has more Italian restaurants than Chinese ones. | New York has more Italian restaurants than Chinese ones. | none | 8 | calm | yes |
| 86 | Daniel | New York has more Italian restaurants, um, than Chinese ones. | New York has more Italian restaurants, um, than Chinese ones. | filler | 28 | panicking | yes |
| 87 | Daniel | New York has more Italian restaurants [0.7 s of silence] than Chinese ones. | New York has more Italian restaurants than Chinese ones. | pause | 31 | panicking | yes |
| 88 | Daniel | New York has more Italian restaurants than, than Chinese ones. | New York has more Italian restaurants than, than Chinese ones. | restart | 28 | panicking | yes |
| 89 | Karen | New York has more Italian restaurants than Chinese ones. | New York has more Italian restaurants than Chinese ones. | none | 8 | calm | yes |
| 90 | Karen | New York has more Italian restaurants, um, than Chinese ones. | New York has more Italian restaurants, um, than Chinese ones. | filler | 28 | panicking | yes |
| 91 | Karen | New York has more Italian restaurants [0.7 s of silence] than Chinese ones. | New York has more Italian restaurants than Chinese ones. | pause | 26 | panicking | yes |
| 92 | Karen | New York has more Italian restaurants than, than Chinese ones. | New York has more Italian restaurants than, than Chinese ones. | restart | 28 | panicking | yes |
| 93 | Rishi | New York has more Italian restaurants than Chinese ones. | New York has more Italian restaurants than Chinese ones. | none | 8 | calm | yes |
| 94 | Rishi | New York has more Italian restaurants, um, than Chinese ones. | New York has more Italian restaurants, um, than Chinese ones. | filler | 28 | panicking | yes |
| 95 | Rishi | New York has more Italian restaurants [0.7 s of silence] than Chinese ones. | New York has more Italian restaurants than Chinese ones. | pause | 33 | panicking | yes |
| 96 | Rishi | New York has more Italian restaurants than, than Chinese ones. | New York has more Italian restaurants than, than Chinese ones. | restart | 28 | panicking | yes |
| 97 | Samantha | New York has more Korean restaurants than Greek ones. | New York has more Korean restaurants than Greek ones. | none | 8 | calm | yes |
| 98 | Samantha | New York has more, um, Korean restaurants than Greek ones. | New York has more, um, Korean restaurants than Greek ones. | filler | 28 | panicking | yes |
| 99 | Samantha | New York has more [0.7 s of silence] Korean restaurants than Greek ones. | New York has more Korean restaurants than Greek ones. | pause | 31 | panicking | yes |
| 100 | Samantha | New York has more, more Korean restaurants than Greek ones. | New York has more, more Korean restaurants than Greek ones. | restart | 28 | panicking | yes |
| 101 | Daniel | New York has more Korean restaurants than Greek ones. | New York has more Korean restaurants than Greek ones. | none | 8 | calm | yes |
| 102 | Daniel | New York has more, um, Korean restaurants than Greek ones. | New York has more, um, Korean restaurants than Greek ones. | filler | 28 | panicking | yes |
| 103 | Daniel | New York has more [0.7 s of silence] Korean restaurants than Greek ones. | New York has more Korean restaurants than Greek ones. | pause | 33 | panicking | yes |
| 104 | Daniel | New York has more, more Korean restaurants than Greek ones. | New York has more, more Korean restaurants than Greek ones. | restart | 28 | panicking | yes |
| 105 | Karen | New York has more Korean restaurants than Greek ones. | New York has more Korean restaurants than Greek ones. | none | 8 | calm | yes |
| 106 | Karen | New York has more, um, Korean restaurants than Greek ones. | New York has more, um, Korean restaurants than Greek ones. | filler | 28 | panicking | yes |
| 107 | Karen | New York has more [0.7 s of silence] Korean restaurants than Greek ones. | New York has more Korean restaurants than Greek ones. | pause | 28 | panicking | yes |
| 108 | Karen | New York has more, more Korean restaurants than Greek ones. | New York has more, more Korean restaurants than Greek ones. | restart | 28 | panicking | yes |
| 109 | Rishi | New York has more Korean restaurants than Greek ones. | New York has more Korean restaurants than Greek ones. | none | 8 | calm | yes |
| 110 | Rishi | New York has more, um, Korean restaurants than Greek ones. | New York has more, um, Korean restaurants than Greek ones. | filler | 28 | panicking | yes |
| 111 | Rishi | New York has more [0.7 s of silence] Korean restaurants than Greek ones. | New York has more Korean restaurants than Greek ones. | pause | 34 | panicking | yes |
| 112 | Rishi | New York has more, more Korean restaurants than Greek ones. | New York has more, more Korean restaurants than Greek ones. | restart | 28 | panicking | yes |
| 113 | Samantha | New York has more Turkish restaurants than Irish ones. | New York has more Turkish restaurants than Irish ones. | none | 8 | calm | yes |
| 114 | Samantha | New York has more Turkish restaurants, um, than Irish ones. | New York has more Turkish restaurants, um, than Irish ones. | filler | 28 | panicking | yes |
| 115 | Samantha | New York has more Turkish restaurants [0.7 s of silence] than Irish ones. | New York has more Turkish restaurants than Irish ones. | pause | 34 | panicking | yes |
| 116 | Samantha | New York has more Turkish restaurants than, than Irish ones. | New York has more Turkish restaurants than, than Irish ones. | restart | 28 | panicking | yes |
| 117 | Daniel | New York has more Turkish restaurants than Irish ones. | New York has more Turkish restaurants than Irish ones. | none | 8 | calm | yes |
| 118 | Daniel | New York has more Turkish restaurants, um, than Irish ones. | New York has more Turkish restaurants, um, than Irish ones. | filler | 28 | panicking | yes |
| 119 | Daniel | New York has more Turkish restaurants [0.7 s of silence] than Irish ones. | New York has more Turkish restaurants than Irish ones. | pause | 33 | panicking | yes |
| 120 | Daniel | New York has more Turkish restaurants than, than Irish ones. | New York has more Turkish restaurants than, than Irish ones. | restart | 28 | panicking | yes |
| 121 | Karen | New York has more Turkish restaurants than Irish ones. | New York has more Turkish restaurants than Irish ones. | none | 8 | calm | yes |
| 122 | Karen | New York has more Turkish restaurants, um, than Irish ones. | New York has more Turkish restaurants, um, than Irish ones. | filler | 28 | panicking | yes |
| 123 | Karen | New York has more Turkish restaurants [0.7 s of silence] than Irish ones. | New York has more Turkish restaurants than Irish ones. | pause | 30 | panicking | yes |
| 124 | Karen | New York has more Turkish restaurants than, than Irish ones. | New York has more Turkish restaurants than, than Irish ones. | restart | 28 | panicking | yes |
| 125 | Rishi | New York has more Turkish restaurants than Irish ones. | New York has more Turkish restaurants than Irish ones. | none | 8 | calm | yes |
| 126 | Rishi | New York has more Turkish restaurants, um, than Irish ones. | New York has more Turkish restaurants, um, than Irish ones. | filler | 28 | panicking | yes |
| 127 | Rishi | New York has more Turkish restaurants [0.7 s of silence] than Irish ones. | New York has more Turkish restaurants than Irish ones. | pause | 33 | panicking | yes |
| 128 | Rishi | New York has more Turkish restaurants than, than Irish ones. | New York has more Turkish restaurants than, than Irish ones. | restart | 28 | panicking | yes |
| 129 | Samantha | New York’s streets have more ginkgo trees than cherry trees. | New York streets have more ginkgo trees than cherry trees. | none | 8 | calm | yes |
| 130 | Samantha | New York’s streets have more, um, ginkgo trees than cherry trees. | New York streets have more, um, ginkgo trees than cherry trees. | filler | 28 | panicking | yes |
| 131 | Samantha | New York’s streets have more [0.7 s of silence] ginkgo trees than cherry trees. | New York streets have more ginkgo trees than cherry trees. | pause | 31 | panicking | yes |
| 132 | Samantha | New York’s streets have more, more ginkgo trees than cherry trees. | New York streets have more, more ginkgo trees than cherry trees. | restart | 28 | panicking | yes |
| 133 | Daniel | New York’s streets have more ginkgo trees than cherry trees. | New York's streets have more ginkgo trees than cherry trees. | none | 8 | calm | yes |
| 134 | Daniel | New York’s streets have more, um, ginkgo trees than cherry trees. | New York's streets have more, um, ginkgo trees than cherry trees. | filler | 28 | panicking | yes |
| 135 | Daniel | New York’s streets have more [0.7 s of silence] ginkgo trees than cherry trees. | New York's streets have more ginkgo trees than cherry trees. | pause | 28 | panicking | yes |
| 136 | Daniel | New York’s streets have more, more ginkgo trees than cherry trees. | New York's streets have more, more ginkgo trees than cherry trees. | restart | 28 | panicking | yes |
| 137 | Karen | New York’s streets have more ginkgo trees than cherry trees. | New York's streets have more ginkgo trees than cherry trees. | none | 8 | calm | yes |
| 138 | Karen | New York’s streets have more, um, ginkgo trees than cherry trees. | New York's streets have more, um, ginkgo trees than cherry trees. | filler | 28 | panicking | yes |
| 139 | Karen | New York’s streets have more [0.7 s of silence] ginkgo trees than cherry trees. | New York's streets have more ginkgo trees than cherry trees. | pause | 28 | panicking | yes |
| 140 | Karen | New York’s streets have more, more ginkgo trees than cherry trees. | New York's streets have more, more ginkgo trees than cherry trees. | restart | 28 | panicking | yes |
| 141 | Rishi | New York’s streets have more ginkgo trees than cherry trees. | New York's streets have more ginkgo trees than cherry trees. | none | 8 | calm | yes |
| 142 | Rishi | New York’s streets have more, um, ginkgo trees than cherry trees. | New York's streets have more, um, ginkgo trees than cherry trees. | filler | 28 | panicking | yes |
| 143 | Rishi | New York’s streets have more [0.7 s of silence] ginkgo trees than cherry trees. | New York's streets have more ginkgo trees than cherry trees. | pause | 34 | panicking | yes |
| 144 | Rishi | New York’s streets have more, more ginkgo trees than cherry trees. | New York's streets have more, more ginkgo trees than cherry trees. | restart | 28 | panicking | yes |
| 145 | Samantha | New York’s streets have more red maple trees than pin oak trees. | New York streets have more red maple trees than pin oak trees. | none | 8 | calm | yes |
| 146 | Samantha | New York’s streets have more red maple trees, um, than pin oak trees. | New York streets have more red maple trees, um, than pin oak trees. | filler | 28 | panicking | yes |
| 147 | Samantha | New York’s streets have more red maple trees [0.7 s of silence] than pin oak trees. | New York streets have more red maple trees than pin oak trees. | pause | 31 | panicking | yes |
| 148 | Samantha | New York’s streets have more red maple trees than, than pin oak trees. | New York streets have more red maple trees than, than pin oak trees. | restart | 28 | panicking | yes |
| 149 | Daniel | New York’s streets have more red maple trees than pin oak trees. | New York's streets have more red maple trees than pin oak trees. | none | 8 | calm | yes |
| 150 | Daniel | New York’s streets have more red maple trees, um, than pin oak trees. | New York's streets have more red maple trees, um, than pin oak trees. | filler | 28 | panicking | yes |
| 151 | Daniel | New York’s streets have more red maple trees [0.7 s of silence] than pin oak trees. | New York's streets have more red maple trees than pin oak trees. | pause | 31 | panicking | yes |
| 152 | Daniel | New York’s streets have more red maple trees than, than pin oak trees. | New York's streets have more red maple trees than, than pin oak trees. | restart | 28 | panicking | yes |
| 153 | Karen | New York’s streets have more red maple trees than pin oak trees. | New York's streets have more red maple trees than pin oak trees. | none | 8 | calm | yes |
| 154 | Karen | New York’s streets have more red maple trees, um, than pin oak trees. | New York's streets have more red maple trees, um, than pin oak trees. | filler | 28 | panicking | yes |
| 155 | Karen | New York’s streets have more red maple trees [0.7 s of silence] than pin oak trees. | New York's streets have more red maple trees than pin oak trees. | pause | 25 | panicking | yes |
| 156 | Karen | New York’s streets have more red maple trees than, than pin oak trees. | New York's streets have more red maple trees than pin oak trees. | none | 8 | calm | **no** |
| 157 | Rishi | New York’s streets have more red maple trees than pin oak trees. | New York's streets have more red maple trees than pin oak trees. | none | 8 | calm | yes |
| 158 | Rishi | New York’s streets have more red maple trees, um, than pin oak trees. | New York's streets have more red maple trees, um, than pin oak trees. | filler | 28 | panicking | yes |
| 159 | Rishi | New York’s streets have more red maple trees [0.7 s of silence] than pin oak trees. | New York's streets have more red maple trees than pin oak trees. | pause | 33 | panicking | yes |
| 160 | Rishi | New York’s streets have more red maple trees than, than pin oak trees. | New York's streets have more red maple trees than, than pin oak trees. | restart | 28 | panicking | yes |
| 161 | Samantha | New York’s streets have more honeylocust trees than sweetgum trees. | New York streets have more honeylocust trees than sweetgum trees. | none | 8 | calm | yes |
| 162 | Samantha | New York’s streets have more, um, honeylocust trees than sweetgum trees. | New York streets have more, um, honeylocust trees than sweetgum trees. | filler | 28 | panicking | yes |
| 163 | Samantha | New York’s streets have more [0.7 s of silence] honeylocust trees than sweetgum trees. | New York streets have more honeylocust trees than sweetgum trees. | pause | 33 | panicking | yes |
| 164 | Samantha | New York’s streets have more, more honeylocust trees than sweetgum trees. | New York streets have more, more honeylocust trees than sweetgum trees. | restart | 28 | panicking | yes |
| 165 | Daniel | New York’s streets have more honeylocust trees than sweetgum trees. | New York's streets have more honeylocust trees than sweetgum trees. | none | 8 | calm | yes |
| 166 | Daniel | New York’s streets have more, um, honeylocust trees than sweetgum trees. | New York's streets have more, um, honeylocust trees than sweetgum trees. | filler | 28 | panicking | yes |
| 167 | Daniel | New York’s streets have more [0.7 s of silence] honeylocust trees than sweetgum trees. | New York's streets have more honeylocust trees than sweetgum trees. | pause | 31 | panicking | yes |
| 168 | Daniel | New York’s streets have more, more honeylocust trees than sweetgum trees. | New York's streets have more, more honeylocust trees than sweetgum trees. | restart | 28 | panicking | yes |
| 169 | Karen | New York’s streets have more honeylocust trees than sweetgum trees. | New York's streets have more honeylocust trees than sweetgum trees. | none | 8 | calm | yes |
| 170 | Karen | New York’s streets have more, um, honeylocust trees than sweetgum trees. | New York's streets have more, um, honeylocust trees than sweetgum trees. | filler | 28 | panicking | yes |
| 171 | Karen | New York’s streets have more [0.7 s of silence] honeylocust trees than sweetgum trees. | New York's streets have more honeylocust trees than sweetgum trees. | pause | 26 | panicking | yes |
| 172 | Karen | New York’s streets have more, more honeylocust trees than sweetgum trees. | New York's streets have more, more honeylocust trees than sweetgum trees. | restart | 28 | panicking | yes |
| 173 | Rishi | New York’s streets have more honeylocust trees than sweetgum trees. | New York's streets have more honeylocust trees than sweetgum trees. | none | 8 | calm | yes |
| 174 | Rishi | New York’s streets have more, um, honeylocust trees than sweetgum trees. | New York's streets have more, um, honeylocust trees than sweetgum trees. | filler | 28 | panicking | yes |
| 175 | Rishi | New York’s streets have more [0.7 s of silence] honeylocust trees than sweetgum trees. | New York's streets have more honeylocust trees than sweetgum trees. | pause | 34 | panicking | yes |
| 176 | Rishi | New York’s streets have more, more honeylocust trees than sweetgum trees. | New York's streets have more, more honeylocust trees than sweetgum trees. | restart | 28 | panicking | yes |
| 177 | Samantha | New York’s streets have more American elm trees than willow oak trees. | New York streets have more American elm trees than willow oak trees. | none | 8 | calm | yes |
| 178 | Samantha | New York’s streets have more American elm trees, um, than willow oak trees. | New York streets have more American elm trees, um, than willow oak trees. | filler | 28 | panicking | yes |
| 179 | Samantha | New York’s streets have more American elm trees [0.7 s of silence] than willow oak trees. | New York streets have more American elm trees than willow oak trees. | pause | 34 | panicking | yes |
| 180 | Samantha | New York’s streets have more American elm trees than, than willow oak trees. | New York streets have more American elm trees than, than willow oak trees. | restart | 28 | panicking | yes |
| 181 | Daniel | New York’s streets have more American elm trees than willow oak trees. | New York's streets have more American elm trees than willow oak trees. | none | 8 | calm | yes |
| 182 | Daniel | New York’s streets have more American elm trees, um, than willow oak trees. | New York's streets have more American elm trees, um, than willow oak trees. | filler | 28 | panicking | yes |
| 183 | Daniel | New York’s streets have more American elm trees [0.7 s of silence] than willow oak trees. | New York's streets have more American elm trees than willow oak trees. | pause | 28 | panicking | yes |
| 184 | Daniel | New York’s streets have more American elm trees than, than willow oak trees. | New York's streets have more American elm trees than, than willow oak trees. | restart | 28 | panicking | yes |
| 185 | Karen | New York’s streets have more American elm trees than willow oak trees. | New York's streets have more American elm trees than willow oak trees. | none | 8 | calm | yes |
| 186 | Karen | New York’s streets have more American elm trees, um, than willow oak trees. | New York's streets have more American elm trees, um, than willow oak trees. | filler | 28 | panicking | yes |
| 187 | Karen | New York’s streets have more American elm trees [0.7 s of silence] than willow oak trees. | New York's streets have more American elm trees than willow oak trees. | pause | 25 | panicking | yes |
| 188 | Karen | New York’s streets have more American elm trees than, than willow oak trees. | New York's streets have more American elm trees than willow oak trees. | none | 8 | calm | **no** |
| 189 | Rishi | New York’s streets have more American elm trees than willow oak trees. | New York's streets have more American elm trees than willow oak trees. | none | 8 | calm | yes |
| 190 | Rishi | New York’s streets have more American elm trees, um, than willow oak trees. | New York's streets have more American elm trees, um, than willow oak trees. | filler | 28 | panicking | yes |
| 191 | Rishi | New York’s streets have more American elm trees [0.7 s of silence] than willow oak trees. | New York's streets have more American elm trees than willow oak trees. | pause | 31 | panicking | yes |
| 192 | Rishi | New York’s streets have more American elm trees than, than willow oak trees. | New York's streets have more American elm trees than, than willow oak trees. | restart | 28 | panicking | yes |
