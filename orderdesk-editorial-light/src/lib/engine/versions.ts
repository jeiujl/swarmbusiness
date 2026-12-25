import type { CatalogIndex, Item } from "@/lib/engine/book-index";
import { bare } from "@/lib/engine/text";
import type { Token } from "@/lib/engine/tokens";
import { stated } from "@/lib/engine/traits";

/**
 * Finds the sister of an item: "QO120 GFCI", "the same but in white", "I'd rather
 * have the cogged one". Everything stays as it is but the thing they name.
 */

export interface Version {
  /** Position in the index. */
  at: number;
  item: Item;
  /** No other item is as close a relative. */
  sure: boolean;
}

/** These differ between sisters without anybody meaning it. */
const LOOSE = new Set(["volts", "coil", "code"]);
/** Below this much in common, two part numbers are no relatives. */
const KIN = 3;

function shared(a: string, b: string): number {
  const most = Math.min(a.length, b.length);
  let front = 0;
  while (front < most && a[front] === b[front]) front++;
  let back = 0;
  while (back < most - front && a[a.length - 1 - back] === b[b.length - 1 - back]) back++;
  return front + back;
}

const hasNoun = (item: Item, other: Item) => [...item.nouns].some((noun) => other.nouns.has(noun));

/** Whether an item is what all of these words say. */
function answersAll(item: Item, said: Token[]): boolean {
  return said.every((token) => {
    const facts = stated(token);
    if (facts.size === 0) return token.means.some((key) => item.keys.has(key));
    return [...facts].some(([name, values]) => [...values].some((value) => item.facts.get(name)?.has(value)));
  });
}

/** Attributes nobody spoke of have to stay what they were. */
function isAlike(item: Item, of: Item, changed: ReadonlySet<string>): boolean {
  return Object.entries(of.sku.attrs).every(([name, value]) => {
    if (LOOSE.has(name) || changed.has(name) || value == null) return true;
    const other = item.sku.attrs[name as keyof Item["sku"]["attrs"]];
    return other == null || String(other) === String(value);
  });
}

/** The item closest to `of` that is also what `said` says, or null when we stock none. */
export function versionOf({ items }: CatalogIndex, of: Item, said: Token[]): Version | null {
  if (said.length === 0) return null;
  const changed = new Set(said.flatMap((token) => [...stated(token).keys()]));
  const wanted = new Set(said.flatMap((token) => token.means));
  const number = bare(of.sku.mpn);
  /** What an item is beyond both the first one and the words. */
  const extra = (item: Item) => item.special.filter((key) => !wanted.has(key) && !of.keys.has(key)).length;
  const kin = items
    .flatMap((item, at) =>
      item !== of && item.sku.category === of.sku.category && hasNoun(item, of) && answersAll(item, said) && isAlike(item, of, changed)
        ? [{ at, item, close: shared(bare(item.sku.mpn), number) - 2 * extra(item) }]
        : [],
    )
    .sort((a, b) => b.close - a.close || a.at - b.at);
  const [best, next] = kin;
  if (!best || best.close < KIN) return null;
  return { at: best.at, item: best.item, sure: !next || best.close > next.close };
}
