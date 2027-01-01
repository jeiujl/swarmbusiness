import type { Price } from "@/lib/engine/prices";
import { ouncesIn, TIMES, unitWord, type Unit } from "@/lib/engine/units";
import { holds as holdsOf, isPoured, volumeWords } from "@/lib/engine/volumes";
import { roundPrice } from "@/lib/pricing";
import { isCut, soldQty } from "@/lib/units-sold";
import type { Sku } from "@/lib/types";

/** Turns what they counted into what we sell: 200 ft of conduit into 20 sticks, $0.19 a foot into $95 a reel. */

export interface Converted {
  /** In selling units. */
  qty: number;
  /** "200 ft is 20 sticks of 10 ft", when something had to be worked out. */
  conversion: string | null;
  /** It did not come out even and was rounded up, or it comes to a number of smaller containers. Somebody has to look. */
  rounded: boolean;
  /** What a person has to settle, when the units do not meet. */
  doubt: string | null;
}

const tidy = (n: number) => String(Math.round(n * 100) / 100);
const grouped = (n: number) => (n >= 10_000 ? n.toLocaleString("en-US") : tidy(n));

/** "10 ft stick", "box of 100": how many hold what. */
function packed(sku: Sku, qty: number): string {
  const { pack } = sku;
  if (!pack) return `${tidy(qty)} ${unitWord(sku.uom, qty)}`;
  const [, noun] = /(stick|length|coil|reel|roll|spool)$/.exec(pack.label) ?? [];
  if (pack.unit === "FT") return `${tidy(qty)} ${(noun ?? unitWord(sku.uom, 1)) + (qty === 1 ? "" : "s")} of ${pack.qty} ft`;
  return `${tidy(qty)} ${unitWord(sku.uom, qty)} of ${pack.qty}`;
}

function into(sku: Sku, count: number, size: number, said: string): Converted {
  const exact = count / size;
  const qty = Math.max(1, Math.ceil(exact - 1e-6));
  const rounded = Math.abs(qty - exact) > 1e-6;
  return {
    qty,
    conversion: rounded ? `${said} is ${tidy(exact)} ${unitWord(sku.uom, 2)}, so ${packed(sku, qty)}` : `${said} is ${packed(sku, qty)}`,
    rounded,
    doubt: null,
  };
}

/** Four quarts for a gallon are fine, and eleven spray cans are not what anybody means by one. */
const MOST_FOR_ONE = 5;

/** So many containers of one size in containers of ours: "1 gal is 4 pieces of 1 qt". `isAmount` for "2 gallons", which is no two of anything. */
function poured(sku: Sku, qty: number, size: number, isAmount: boolean): Converted {
  const own = holdsOf(sku);
  if (own === size && Number.isInteger(qty)) return plain(sku, qty);
  const said = qty === 1 || isAmount ? volumeWords(qty * size) : `${tidy(qty)} of ${volumeWords(size)}`;
  if (own === null) return { ...plain(sku, qty), doubt: `They asked for ${said}, and our description does not say how much is in ours. How many do they need?` };
  if (size > own * MOST_FOR_ONE) return { ...plain(sku, qty), doubt: `They asked for ${said}, and ours holds ${volumeWords(own)}. How many do they need?` };
  const exact = (qty * size) / own;
  const count = Math.max(1, Math.ceil(exact - 1e-6));
  const ours = `${count} ${unitWord(sku.uom, count)} of ${volumeWords(own)}`;
  const isEven = Math.abs(count - exact) < 1e-6;
  return { ...plain(sku, count), conversion: `${said} is ${isEven ? ours : `${tidy(exact)} ${unitWord(sku.uom, 2)}, so ${ours}`}`, rounded: !isAmount || exact !== 1 };
}

/** Wire is cut to the length they asked for. Anything else comes whole, and too many is better than too few. */
const plain = (sku: Sku, qty: number): Converted => ({
  qty: soldQty(sku.uom, isCut(sku.uom) ? qty : Math.ceil(qty - 1e-6)),
  conversion: null,
  rounded: false,
  doubt: null,
});

/** Boxes and cases of what we sell by the piece. */
function oneByOne(sku: Sku, qty: number, unit: Unit, inEach: number | null): Converted {
  const said = `${tidy(qty)} ${unitWord(unit, qty)}`;
  if (inEach) return { ...plain(sku, qty * inEach), conversion: `${said} of ${inEach} is ${tidy(qty * inEach)}` };
  return { ...plain(sku, qty), doubt: `They asked for ${said}, and we sell these one at a time. How many are in their ${unitWord(unit, 1)}?` };
}

/** One pair of these is one of them. */
const IS_A_PAIR = /\b(?:GLASSES|GOGGLES|PLIERS|STRIPPERS?|CUTTERS?|SNIPS)\b/i;

/** From this many on, a bare number in front of a 250 or 500 ft roll means feet. */
const FEET_FROM = 50;

/** Whether an item can be counted that way at all. A breaker has no feet. */
export function sells(sku: Sku, unit: Unit | null): boolean {
  if (unit === "FT") return sku.uom === "FT" || sku.pack?.unit === "FT";
  if (unit === "LB") return sku.uom === "LB" || sku.attrs.weightLb !== undefined;
  if (ouncesIn(unit) !== null) return holdsOf(sku) !== null && isPoured(sku);
  // Wire goes by the thousand and connectors by the hundred. A roll of tape does not.
  if (unit === "HUNDRED" || unit === "THOUSAND") return sku.uom === "FT" || sku.uom === "EA" || sku.pack !== undefined;
  return true;
}

/** Whether an item may come in that shape. Anything comes in a box, and a breaker never on a roll. */
export function comesAs(sku: Sku, unit: Unit | null): boolean {
  if (unit === "RL") return sku.uom === "RL" || sku.uom === "FT" || sku.pack?.unit === "FT";
  if (unit === "CYL" || unit === "DRUM" || unit === "PAIL") return sku.uom === "CYL" || (holdsOf(sku) !== null && isPoured(sku));
  return unit !== "STICK" || sku.uom === "FT" || sku.attrs.lengthFt !== undefined;
}

/**
 * `length` is what they said one roll or stick measures, when they said it.
 * `inEach` is the pack size they wrote: "2 boxes of 10". `holds` is how many fluid
 * ounces are in each: "2 five gallon buckets".
 */
export function toSellingUnits(sku: Sku, qty: number, unit: Unit | null, length: number | null = null, inEach: number | null = null, holds: number | null = null): Converted {
  if (holds !== null) return poured(sku, qty, holds, false);
  const { uom, pack } = sku;
  const feet = pack?.unit === "FT" ? pack.qty : uom === "FT" ? 1 : null;
  switch (unit) {
    case "FT":
      if (uom === "FT") return plain(sku, qty);
      if (feet) return into(sku, qty, feet, `${grouped(qty)} ft`);
      // "100 ft 3/8 x 7/8 lineset", and ours are 50 ft long.
      return sku.attrs.lengthFt && sku.attrs.lengthFt !== qty ? { ...plain(sku, 1), doubt: `They wrote ${grouped(qty)} ft, and ours is ${sku.attrs.lengthFt} ft long. How many do they need?` } : plain(sku, 1);
    case "LB": {
      const weight = sku.attrs.weightLb;
      return weight && uom !== "LB" ? into(sku, qty, weight, `${grouped(qty)} lb`) : plain(sku, qty);
    }
    case "GAL":
    case "QT":
    case "PT":
      return poured(sku, qty, ouncesIn(unit)!, true);
    case "DRUM":
    case "PAIL": {
      const own = holdsOf(sku);
      if (uom === "CYL" || (own !== null && own > ouncesIn("GAL")!)) return plain(sku, qty);
      const ours = own !== null ? `ours holds ${volumeWords(own)}` : pack ? `ours is a ${pack.label}` : "we sell these one at a time";
      return { ...plain(sku, qty), doubt: `They asked for ${tidy(qty)} ${unitWord(unit, qty)}, and ${ours}. How many do they need?` };
    }
    case "RL":
    case "STICK": {
      const wanted = unitWord(unit, qty);
      // "2 rolls of 250 ft" of something we keep on 500 ft reels.
      if (length && feet && length !== feet) return into(sku, qty * length, feet, `${tidy(qty)} ${wanted} of ${length} ft`);
      if (uom === "FT") return { ...plain(sku, qty), doubt: `They asked for ${tidy(qty)} ${wanted}, and we sell this by the foot. How long is ${qty === 1 ? "it" : "each"}?` };
      return plain(sku, qty);
    }
    case "BX":
    case "CS":
    case "BG":
    case "PK": {
      if (pack?.unit === "EA" && inEach && inEach !== pack.qty) return into(sku, qty * inEach, pack.qty, `${tidy(qty)} ${unitWord(unit, qty)} of ${inEach}`);
      // Anything comes in a box. A case holds more than one of them, and nobody here knows how many.
      if (uom === unit || unit === "BX" || (pack && inEach)) return pack || uom === unit || uom === "RL" ? plain(sku, qty) : oneByOne(sku, qty, unit, inEach);
      return pack ? { ...plain(sku, qty), doubt: `They asked for ${tidy(qty)} ${unitWord(unit, qty)}, and ours is a ${pack.label}. How many do they need?` } : oneByOne(sku, qty, unit, inEach);
    }
    case "HUNDRED":
    case "THOUSAND": {
      const count = qty * TIMES[unit]!;
      const said = `${tidy(qty)} ${unitWord(unit, qty)}`;
      if (uom === "FT") return { ...plain(sku, count), conversion: `${said} is ${grouped(count)} ft` };
      if (feet) return into(sku, count, feet, `${grouped(count)} ft`);
      return pack?.unit === "EA" ? into(sku, count, pack.qty, said) : { ...plain(sku, count), conversion: `${said} is ${grouped(count)}` };
    }
    case "PR":
      if (uom === "PR" || IS_A_PAIR.test(sku.description)) return plain(sku, qty);
      return pack?.unit === "EA" ? into(sku, qty * 2, pack.qty, `${tidy(qty)} ${unitWord("PR", qty)}`) : { ...plain(sku, qty * 2), conversion: `${tidy(qty)} ${unitWord("PR", qty)} is ${tidy(qty * 2)}` };
    // How many are on one, only they can say.
    case "LOAD":
      return plain(sku, qty);
    default: {
      if (pack?.unit === "EA") return into(sku, qty, pack.qty, `${grouped(qty)} ${unitWord("EA", qty)}`);
      if (uom === "RL" && feet && unit === null && qty >= FEET_FROM) return into(sku, qty, feet, `${grouped(qty)} ft`);
      return plain(sku, qty);
    }
  }
}

/** How far a price is from anything we would ever charge. */
const strangeness = (price: number, sku: Sku) => Math.abs(Math.log(price / Math.sqrt(sku.cost * sku.list)));

/** A named price for one selling unit. */
export function pricePerSellingUnit(sku: Sku, { value, per }: Price): number {
  const { uom, pack } = sku;
  const inside = pack?.qty ?? 1;
  const closest = (...options: number[]) => options.reduce((a, b) => (strangeness(b, sku) < strangeness(a, sku) ? b : a));
  switch (per) {
    case "FT":
      return roundPrice(pack?.unit === "FT" ? value * pack.qty : value);
    case "THOUSAND":
      return roundPrice((value / 1000) * inside);
    case "HUNDRED":
      return roundPrice((value / 100) * inside);
    case "DOZEN":
      return roundPrice((value / 12) * inside);
    case "LB":
      return roundPrice(uom === "LB" ? value : value * (sku.attrs.weightLb ?? 1));
    case "GAL":
    case "QT":
    case "PT":
      return roundPrice((value * (holdsOf(sku) ?? ouncesIn(per)!)) / ouncesIn(per)!);
    case "EA":
    case null:
      // "12.50 ea" on three boxes is for the box. "0.12 ea" is for one of the hundred.
      return roundPrice(pack && uom !== "FT" ? closest(value, value * pack.qty) : value);
    default:
      return roundPrice(value);
  }
}
