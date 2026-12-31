import type { Item } from "@/lib/engine/book-index";

/**
 * Items that differ in nothing a customer has to settle: the same drier from
 * two makers, the round capacitor and the oval one. A rep takes the usual one,
 * says so, and has the other at hand.
 */

/** What our descriptions say of the usual one and of the other, and how to put it. */
const USUAL: { usual: string; other: string; say: string }[] = [
  { usual: "ROUND", other: "OVAL", say: "They did not say round or oval, so this is the round one." },
  { usual: "440/370V", other: "370V", say: "They did not say the voltage. This one is good for 440 and for 370." },
  { usual: "120/208/240V PRI", other: "120V PRI", say: "They did not say the voltage. This one takes 120, 208 and 240." },
  { usual: "FOOT MOUNT", other: "MULTI MOUNT", say: "They did not say how it mounts." },
  { usual: "1-HOLE", other: "2-HOLE", say: "They did not say one hole or two, so this is the strap with one." },
  { usual: "WIRE-NUT 76B", other: "WING-NUT 452", say: "They did not say with wings or without, so this is the plain kind." },
  { usual: "UNIVERSAL", other: "SNAP FIT", say: "They did not say which fitting, so this is the universal one. The other is a snap fit." },
];

const words = ({ sku }: Item) => ` ${sku.description} `;
const has = (item: Item, some: string) => words(item).includes(` ${some} `);

/** The description with every usual word in the place of the other one, so that only what matters is left. */
const bared = (item: Item): string =>
  USUAL.reduce((text, { usual, other }) => text.replace(` ${other} `, ` ${usual} `), words(item));

/** Whether a customer who does not say which gets either of them. */
export const isEither = (one: Item, other: Item): boolean =>
  one.sku.uom === other.sku.uom && one.sku.category === other.sku.category && bared(one) === bared(other);

/** How far an item is from the usual one, 0 being just that. */
export const oddness = (item: Item): number => USUAL.filter(({ usual, other }) => !has(item, usual) && has(item, other)).length;

/** What to tell the person about the choice we made for them. */
export function choiceSaid(taken: Item, left: Item[]): string {
  const rows = USUAL.filter(({ usual, other }) => (has(taken, usual) && left.some((item) => !has(item, usual) && has(item, other))) || (!has(taken, usual) && has(taken, other) && left.some((item) => has(item, usual))));
  if (rows.length > 0) return has(taken, rows[0].usual) ? rows[0].say : `They did not say which one. This is ${taken.sku.brand} ${taken.sku.mpn}, as they bought before.`;
  const makers = [...new Set(left.map(({ sku }) => sku.brand))].filter((brand) => brand !== taken.sku.brand);
  return `They did not say which brand. This is ${taken.sku.brand}, and we have the same from ${makers.join(" and ")}.`;
}
