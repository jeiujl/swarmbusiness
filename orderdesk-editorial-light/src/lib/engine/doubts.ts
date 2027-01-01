import type { Reading } from "@/lib/engine/amounts";
import type { Ask } from "@/lib/engine/ask";
import type { Item } from "@/lib/engine/book-index";
import type { Found } from "@/lib/engine/match";
import type { Piece } from "@/lib/engine/pieces";
import { stated } from "@/lib/engine/traits";
import { ouncesIn } from "@/lib/engine/units";
import { count } from "@/lib/format";
import type { Sku, Span, Uom } from "@/lib/types";

/**
 * When a count is a guess. A line that is sure of its item and not of its count
 * is the most expensive kind of wrong, so whatever speaks against the count is
 * said on the line.
 */

/** A count written less plainly than this could be a size or a rating. */
const PLAIN = 60;
/** A bare number in front of the words is their count. One behind them may be a size. */
const FIRST = 78;
/** An order for ten times what all branches hold is more likely a misreading. */
const TIMES_STOCK = 10;
/** And nobody needs asking below these, however little of it we keep. */
const ALWAYS_FINE: Partial<Record<Uom, number>> = { FT: 2500, EA: 250 };
const FINE_IN_PACKS = 100;

function isFarBeyondStock({ stock, uom }: Sku, qty: number): boolean {
  const held = Object.values(stock).reduce((sum, here) => sum + here, 0);
  return qty > Math.max(held * TIMES_STOCK, ALWAYS_FINE[uom] ?? FINE_IN_PACKS);
}

/** "QO single pole 20": the figure is a size of what we found, and no other word gave that size. */
function isAlsoSize(reading: Reading, { words, parts }: Ask, { facts }: Item): boolean {
  if (parts.length > 0 || reading.prior >= FIRST || reading.unit || reading.qty === 1) return false;
  const given = new Set(words.flatMap(({ token }) => [...stated(token).keys()]));
  return [...facts].some(([name, values]) => !given.has(name) && values.has(String(reading.qty)));
}

const EXAMPLE_FOLLOWS = /(?:\bexamples?|\be\.g\.?|\bfor instance)[ \t:,(-]{0,4}$/i;
const CALLED_EXAMPLE = /\b(?:is|are|was|as|just|only|this|an) examples?\b|[\t(]examples?\b/i;
/** "99 QO120 is only an example", as the sheet says that shows how to fill it in. */
export const isExample = (text: string, { start, end }: Span): boolean =>
  EXAMPLE_FOLLOWS.test(text.slice(Math.max(0, start - 30), start)) || CALLED_EXAMPLE.test(text.slice(start, end + 60).split(/\n|[.;] /, 1)[0]);

/** What speaks against a count, in a sentence for the person checking, or null. */
export function countDoubt({ rival, ask }: Piece, reading: Reading, qty: number, match: Found | null): string | null {
  if (!match || reading.qty === null) return null;
  const read = count(reading.qty);
  if (isFarBeyondStock(match.item.sku, qty)) return `${count(qty)} is far more than we stock. Is the count right?`;
  if (rival !== null) return `They wrote ${count(rival)} as well. Is ${read} the count?`;
  // "25 lb 448a" is one 25 lb jug.
  const jugs = reading.unit === "LB" ? reading.qty / (match.item.sku.attrs.weightLb ?? Infinity) : 0;
  if (jugs >= 1 && Number.isInteger(jugs)) return null;
  // "2 quarts" of what we have in quarts says it all, and any other size is worked out on the line.
  if (ouncesIn(reading.unit) !== null || reading.holds !== undefined) return null;
  const guessed = (reading.prior < PLAIN && reading.qty > 1) || reading.coded || isAlsoSize(reading, ask, match.item);
  return guessed ? `Count read as ${read}. Please check it.` : null;
}
