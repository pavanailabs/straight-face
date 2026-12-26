// The animals that judge you when you play alone. They only hear how you said it. None of
// them is ever given the truth, so fooling them is up to you.
import type { CharacterId } from "../convex/content/rounds";
import type { HeardWord, Reading, Tell } from "./tells";

export type Opinion = { character: CharacterId; believes: boolean; line: string };

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} seconds`;
const bare = (text: string) => text.replace(/[.,!?;:]+$/, "");

export function juryOn(speaker: CharacterId, { tells, wobble, wordsPerMinute }: Reading, words: HeardWord[]): Opinion[] {
  const find = <K extends Tell["kind"]>(kind: K) => tells.find((t): t is Extract<Tell, { kind: K }> => t.kind === kind);
  const fillers = tells.filter((t) => t.kind === "filler");
  const longest = tells.filter((t) => t.kind === "pause").sort((a, b) => b.ms - a.ms)[0];
  const [wait, restart, rushed, dodge] = [find("wait"), find("restart"), find("rushed"), find("dodge")];

  const minds: Record<CharacterId, () => Omit<Opinion, "character">> = {
    // Pip can't stand silence.
    pip: () => {
      if (longest) return { believes: false, line: `You stopped for ${seconds(longest.ms)} before “${bare(words[longest.word].text)}”! I've had whole coffees shorter than that!` };
      if (wait) return { believes: false, line: `${seconds(wait.ms)} before you even started! What were you doing in there?!` };
      return { believes: true, line: "No gaps! No gaps at all! I believe you! I believe everyone! I'm so tired!" };
    },
    // Marguerite has married enough smooth talkers.
    marguerite: () => {
      if (tells.length === 0) return { believes: false, line: "Not one stumble, darling. My third husband spoke like that. They never found the boat." };
      if (dodge) return { believes: false, line: `You never quite said “${dodge.name}”, darling. I noticed. I always notice.` };
      return { believes: true, line: "You stumbled, darling. Only honest people are that bad at it." };
    },
    // Vinnie counts the "um"s.
    vinnie: () => {
      if (fillers.length > 0) return { believes: false, line: `I counted ${fillers.length === 1 ? "one “um”" : `${fillers.length} “um”s`}. Where I'm from, that's a confession.` };
      if (restart) return { believes: false, line: "You started that word twice. I know a guy who did that. He's a hat now." };
      return { believes: true, line: "Zero “um”s. That's a professional. I got a job for you, no questions." };
    },
    // Doug admires anyone who sounds like a person.
    doug: () => {
      if (rushed) return { believes: false, line: `${wordsPerMinute} words a minute? We humans, such as me, speak at the normal human speed.` };
      if (wobble >= 70) return { believes: false, line: "You seem nervous. I would know. I am never nervous. This is my own hair." };
      return { believes: true, line: "A convincing human voice. I have made a note of it. For no reason." };
    },
    // Ms. Biscuit was hardly listening.
    biscuit: () =>
      wobble >= 45
        ? { believes: false, line: "I woke up for that. It wasn't worth it, and it wasn't true." }
        : { believes: true, line: "Fine. True. Whatever ends this fastest." },
  };
  return (["pip", "marguerite", "vinnie", "doug", "biscuit"] as const)
    .filter((c) => c !== speaker)
    .slice(0, 3)
    .map((character) => ({ character, ...minds[character]() }));
}
