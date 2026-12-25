/*
 * What the drawn keyboard offers above its keys. It has only ever read these
 * sentences, so whatever it suggests is something TextPilot can answer.
 */
const HEARD = [
  "Book dinner for 4 Friday",
  "Book dinner for 2 tomorrow at 7",
  "Book a table for 6 Saturday at 8",
  "Remind me when my flight drops",
  "Remind me to call Mom at 6",
  "Remind me to water the plants tomorrow",
  "Remind me to stretch every day at 3",
  "Split this receipt & text Jake",
  "Morning briefing",
  "Track my package",
  "Prep me for my 3pm call",
  "Tell Sam I’m running late",
  "Text Jake I’ll be there at 8",
  "Text Ana happy birthday",
  "What’s tomorrow look like?",
  "What’s on my calendar Friday?",
  "What do you know about me?",
  "Lunch with Ana tomorrow at 1",
  "Coffee with Sam Friday at 10",
  "My mom’s birthday is March 3",
  "Move my 3pm call to Monday",
  "Add oat milk to my list",
  "How much does it cost?",
  "What can you do?",
  "Remember I like window seats",
];

const START = "";
const bare = (word: string) => word.toLowerCase().replace(/[?.!,]/g, "");

/** For each word, what has followed it and how often. */
const after = new Map<string, Map<string, number>>();
const words = new Map<string, number>();
for (const line of HEARD) {
  let before = START;
  for (const raw of line.split(" ")) {
    const word = raw.replace(/[?.!,]$/, "");
    const next = after.get(before) ?? new Map<string, number>();
    next.set(word, (next.get(word) ?? 0) + 1);
    after.set(before, next);
    words.set(word, (words.get(word) ?? 0) + 1);
    before = bare(word);
  }
}

const ranked = (from: Iterable<[string, number]>) => [...from].sort((a, b) => b[1] - a[1]).map(([word]) => word);

/** Up to three words that could come next, or could finish the one being typed. */
export function suggest(draft: string): string[] {
  const typed = draft.split(/\s+/);
  const partial = typed.pop() ?? "";
  const likely = after.get(bare(typed.at(-1) ?? START)) ?? new Map<string, number>();
  if (!partial) return ranked(likely).slice(0, 3);
  const starts = (word: string) => word.toLowerCase().startsWith(partial.toLowerCase()) && word !== partial;
  const picks = new Set([...ranked(likely), ...ranked(words)].filter(starts));
  const shout = /^[A-Z]/.test(partial);
  return [...new Set([...picks].map((word) => (shout ? word[0].toUpperCase() + word.slice(1) : word)))].slice(0, 3);
}

/** The draft with a suggestion taken. */
export const accept = (draft: string, word: string) => `${draft.replace(/\S+$/, "")}${word} `;
