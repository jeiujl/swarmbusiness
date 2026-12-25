import { curl } from "@/lib/sim/text";
import type { Memory, Message, World } from "@/lib/sim/types";
import { askedFor } from "./view";

/*
 * Which of the things it remembers a reply leaned on. The engine knows but
 * doesn't say, so this goes by the reply's own words. The tests put the
 * engine's real replies through it, and fail if the wording moves on without it.
 */

const SAYS: Readonly<Record<string, RegExp>> = {
  home: /\bclose to home\b/,
  "jake-shellfish": /\bin case Jake’s coming\b|\bJake can’t have it\b/,
  diet: /\bKeeping it vegetarian\b/,
  "dinner-budget": /\bStaying under \$\d/,
  "seat-window": /\bbecause you like the window\b/,
  "split-style": /\bthe way you like it with Jake\b/,
  "side-gate": /\bbehind the side gate\b/,
};

function leansOn(said: string, { key, text, quote }: Memory): boolean {
  if (said.includes(text) || (quote && said.includes(curl(quote)))) return true;
  // A limit the visitor gave just now isn't the one it remembers.
  const amount = /\$\d+/.exec(text)?.[0];
  return (SAYS[key]?.test(said) ?? false) && (!amount || said.includes(amount));
}

/** What a reply leaned on. A fact learned from the same text, or a later one, had nothing to do with it. */
export function used(w: World, reply: Message): Memory[] {
  if (reply.from !== "pilot" || reply.kind !== "text") return [];
  return w.memories.filter((m) => leansOn(reply.text, m) && (w.messages.find((x) => x.id === m.messageId)?.turn ?? 0) < reply.turn);
}

/** What the visitor had texted the last time this one came in useful. */
export function lastUsedFor(w: World, memory: Memory): string | undefined {
  const reply = w.messages.findLast((m) => used(w, m).includes(memory));
  return askedFor(w.messages, reply?.id);
}
