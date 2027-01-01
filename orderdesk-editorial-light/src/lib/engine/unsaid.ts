import type { Ask } from "@/lib/engine/ask";
import type { Item } from "@/lib/engine/book-index";
import type { Found } from "@/lib/engine/match";
import { asFraction } from "@/lib/engine/numbers";
import type { Piece } from "@/lib/engine/pieces";
import { attribute, numberKey, type Meaning } from "@/lib/engine/words";

/**
 * What our item is and they never said. "3 gate valves" fits the one gate
 * valve we carry, and that is a 3/4: somebody has to ask before it ships.
 */

/** Everything a customer could have written to say the size of an item. */
function sizeKeys({ sku: { attrs } }: Item): Meaning[] {
  const sides = [attrs.size, ...(attrs.dims?.split("x") ?? [])].filter((side) => side !== undefined);
  return [
    ...sides.flatMap((side) => [attribute("size", side), numberKey(side), numberKey(asFraction(side) ?? side)]),
    ...(attrs.dims ? [attribute("dims", attrs.dims)] : []),
  ];
}

const saysAny = ({ words }: Ask, keys: Meaning[]) => words.some(({ token }) => token.means.some((key) => keys.includes(key)));

/** What to ask them, null when they said all that matters. A name on file that has no size in it needs none. */
export function leftUnsaid({ item, comparison }: Found, { ask }: Piece): string | null {
  if (comparison.hit || comparison.alias) return null;
  // A ceiling box for a finished ceiling is no use before there is one.
  if (item.special.includes("oldwork") && !ask.means.has("oldwork")) return "They did not say old work, and ours is. Please check it.";
  const { category, attrs } = item.sku;
  // Any step bit drills the hole. A valve has to fit the pipe.
  if (category === "mro" || (!attrs.size && !attrs.dims) || saysAny(ask, sizeKeys(item))) return null;
  return `They did not say the size, and ours is ${attrs.size ? `${attrs.size} inch` : attrs.dims}. Please check it.`;
}
