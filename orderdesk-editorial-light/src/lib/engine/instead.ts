import type { Ask, AskWord } from "@/lib/engine/ask";
import { CALLED, type Item } from "@/lib/engine/book-index";
import { EITHER_OR } from "@/lib/engine/lexicon";
import { isSize, pairKind } from "@/lib/engine/numbers";
import type { Token } from "@/lib/engine/tokens";
import { attribute, numberKey, type Meaning } from "@/lib/engine/words";

/** What our item is in place of what a word asks for: 16/3 where they wrote 10/3, sweat where they wrote flare. */
export interface Instead {
  wrote: string;
  is: string;
  /** 10/4 is nearer to 10/3 than 16/3 is. */
  isNear: boolean;
}

/** Words of which goods can only be one, with the way people say them. */
const rows = EITHER_OR.trim().split("\n").map((row) => new Map<Meaning, string>(row.split(", ").map((one) => one.split(": ") as [Meaning, string])));

/** An item that is 12/3 is not the 12/2 they want, and a capacitor of 5 MFD is no 40/5. */
function otherPair({ sku, pairs }: Item, { value }: Token): Instead | null {
  const kind = pairKind(value);
  const single = kind === "capacitor" && sku.attrs.mfd ? `${sku.attrs.mfd} MFD` : undefined;
  const own = kind === null ? undefined : (pairs.find((pair) => pairKind(pair) === kind) ?? single);
  const [first] = value.split(/[-/](?!0)/);
  return own === undefined ? null : { wrote: value, is: own, isNear: own.split(/[-/](?!0)/)[0] === first };
}

/** A bore of 1-7/16 is not the 1 inch we have. Of two sizes given, one may be the thread or the depth. */
function otherSize({ sku }: Item, { value }: Token, { words }: Ask): Instead | null {
  const { size } = sku.attrs;
  if (!size || !isSize(value)) return null;
  const own = [attribute("size", size), numberKey(size)];
  if (words.some(({ token }) => token.means.some((key) => own.includes(key)))) return null;
  return { wrote: `${value} inch`, is: `${size} inch`, isNear: false };
}

/** The word of ours where theirs would stand, unless they wrote that one too: an adapter "sweat x threaded". */
function otherWord({ keys }: Item, { token, written }: AskWord, { means }: Ask): Instead | null {
  const row = rows.find((one) => token.means.some((key) => one.has(key)));
  const own = row && [...row].find(([key]) => (keys.get(key) ?? 0) > CALLED);
  return own && !means.has(own[0]) ? { wrote: written, is: own[1], isNear: false } : null;
}

/** For a word that an item says nothing about. Null when it does not say otherwise either. */
export function insteadOf(item: Item, word: AskWord, ask: Ask): Instead | null {
  if (word.role === "number") return otherPair(item, word.token) ?? otherSize(item, word.token, ask);
  return word.role === "feature" ? otherWord(item, word, ask) : null;
}
