import type { Message } from "./message";
import { stem } from "./reel";

/**
 * Which way a message leans, for when no rule is sure.
 *
 * Every word and pair of words adds its weight to the intents it tends to turn
 * up with, and so do a few plain facts such as "ends in a question mark". The
 * weights sit in a word list next to each inbox, so an answer can always be
 * traced back to the words that gave it.
 *
 * In the lists, `^is` is a message that starts with "is", `#` is any number,
 * `$#` is any amount of money, `:laughing` is an emoji, `@you` means it talks
 * to the creator, `@i` means it talks about the writer, and `@size0` to
 * `@size5` run from a word or two to a paragraph.
 */
export interface IntentHints {
  /** How common the intent is before a word is read. */
  start: number;
  /** Words by weight, separated by "|". A 9 all but settles it, a 2 is a nudge. */
  words: Readonly<Record<number, string>>;
}

export type HintList<Intent extends string> = Readonly<Record<Intent, IntentHints>>;

export interface Lean<Intent extends string> {
  intent: Intent;
  /** 0 to 1. */
  sure: number;
  /** Close second, if there is one. */
  next: Intent | null;
  /** Words from the message that pulled it this way. */
  words: string[];
  shares: Readonly<Record<Intent, number>>;
}

const TOKEN = /[\p{L}\p{N}'$\u00A3\u20AC]+|\?/gu;
const ABOUT_THEM = /^(?:i|my|me|mine|i'm|i've|we|our|us|we're)$/;
const TO_CREATOR = /^(?:you|your|you're|you've|yours)$/;

/** Everything about a message that a word list can have an opinion on. */
function traitsOf(message: Pick<Message, "tidy" | "emoji">): string[] {
  const words = (message.tidy.replace(/\u00B7+/g, " ").match(TOKEN) ?? []).map((word) =>
    /^\p{N}+$/u.test(word) ? "#" : /^[$\u00A3\u20AC]\d/.test(word) ? "$#" : word,
  );
  const roots = words.map((word) => stem(word));
  const traits = new Set<string>(roots);
  roots.slice(1).forEach((root, index) => traits.add(`${roots[index]!} ${root}`));
  if (roots[0]) traits.add(`^${roots[0]}`);
  for (const [name, shown] of Object.entries(message.emoji)) if (shown) traits.add(`:${name}`);
  if (words.some((word) => ABOUT_THEM.test(word))) traits.add("@i");
  if (words.some((word) => TO_CREATOR.test(word))) traits.add("@you");
  traits.add(`@size${Math.min(5, Math.floor(roots.length / 3))}`);
  return [...traits];
}

type Weights = Map<string, readonly (readonly [intent: number, weight: number])[]>;

const read = new WeakMap<object, Weights>();

function weightsOf<Intent extends string>(hints: HintList<Intent>, intents: readonly Intent[]): Weights {
  const known = read.get(hints);
  if (known) return known;
  const weights = new Map<string, [number, number][]>();
  intents.forEach((intent, index) => {
    for (const [weight, list] of Object.entries(hints[intent].words)) {
      for (const word of list.split("|")) weights.set(word, [...(weights.get(word) ?? []), [index, Number(weight)]]);
    }
  });
  read.set(hints, weights);
  return weights;
}

export function leanOf<Intent extends string>(message: Pick<Message, "tidy" | "emoji">, hints: HintList<Intent>): Lean<Intent> {
  const intents = Object.keys(hints) as Intent[];
  const weights = weightsOf(hints, intents);
  const traits = traitsOf(message);
  // A long message isn't surer than a short one because it has more words.
  const scale = 1 / Math.sqrt(Math.max(1, traits.length));

  const totals = intents.map((intent) => hints[intent].start);
  for (const trait of traits) for (const [index, weight] of weights.get(trait) ?? []) totals[index]! += weight * scale;

  const top = Math.max(...totals);
  const raw = totals.map((total) => Math.exp(total - top));
  const sum = raw.reduce((all, value) => all + value, 0);
  const order = intents.map((intent, index) => ({ intent, index, share: raw[index]! / sum })).sort((a, b) => b.share - a.share);
  const [best, second] = order;
  const pulls = traits
    .filter((trait) => !/^[:@^#$]/.test(trait) && trait !== "?")
    .map((trait) => ({ trait, weight: weights.get(trait)?.find(([index]) => index === best!.index)?.[1] ?? 0 }))
    .filter(({ weight }) => weight > 0)
    .sort((a, b) => b.weight - a.weight || b.trait.length - a.trait.length);

  return {
    intent: best!.intent,
    sure: best!.share,
    next: second && second.share > 0.2 ? second.intent : null,
    words: pulls.slice(0, 3).map(({ trait }) => trait),
    shares: Object.fromEntries(order.map(({ intent, share }) => [intent, share])) as Record<Intent, number>,
  };
}
