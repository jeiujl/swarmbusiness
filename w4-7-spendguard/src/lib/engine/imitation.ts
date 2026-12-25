import type { Vendor } from "@/lib/types";

/** Letters from other alphabets that look like Latin ones. */
const FOREIGN_TWINS: Record<string, string> = {
  а: "a", в: "b", с: "c", е: "e", һ: "h", і: "i", ј: "j", к: "k", ӏ: "l", м: "m", о: "o", р: "p", ѕ: "s",
  т: "t", у: "y", х: "x",
  α: "a", ε: "e", ι: "i", κ: "k", ν: "v", ο: "o", ρ: "p", τ: "t", υ: "u", χ: "x",
};

/** Digits and symbols that stand in for letters, and letters that pass for each other in a table row. */
const LOOKALIKES: Record<string, string> = {
  "0": "o", "1": "l", "3": "e", "4": "a", "5": "s", "7": "t", "8": "b", "9": "g",
  "@": "a", $: "s", "|": "l", "!": "l", i: "l",
};

const LEGAL_FORM = /[\s,]+(inc|llc|ltd|limited|corp|corporation|co|gmbh|plc)\.?$/;

/** A changed letter in a short name is usually another word (Slick, Stables). In a long one it is not a coincidence. */
const LONG_NAME = 8;
const SHORTEST_NAME = 4;

/** Whether a name could be taken for an approved vendor's: "Notlon" for Notion, "Data-dog" for Datadog. */
export function imitates(name: string, approvedName: string): boolean {
  const [a, b] = [outline(name), outline(approvedName)];
  if (a.length === 0 || b.length === 0) return false;
  if (a === b) return true;
  if (Math.min(a.length, b.length) < SHORTEST_NAME || a[0] !== b[0]) return false;
  return isOneSlipAway(a, b);
}

const imitatedBy = new WeakMap<Record<string, Vendor>, Map<string, Vendor | null>>();

/** The approved vendor whose name this one imitates. Remembered per vendor list, because every request asks. */
export function imitatedVendor(vendor: Vendor, vendors: Record<string, Vendor>): Vendor | null {
  if (vendor.status === "approved") return null;
  let known = imitatedBy.get(vendors);
  if (!known) imitatedBy.set(vendors, (known = new Map()));
  let imitated = known.get(vendor.id);
  if (imitated === undefined) {
    const approved = Object.values(vendors).filter((other) => other.status === "approved");
    imitated = approved.find((other) => imitates(vendor.name, other.name)) ?? null;
    known.set(vendor.id, imitated);
  }
  return imitated;
}

/**
 * What a name looks like at a glance: one case, no accents, spaces or punctuation, and one letter for each family of
 * lookalikes.
 */
function outline(name: string): string {
  const plain = name.toLowerCase().normalize("NFKD").replace(LEGAL_FORM, "");
  const letters = Array.from(plain, (char) => FOREIGN_TWINS[char] ?? char).map((char) => LOOKALIKES[char] ?? char);
  return letters.join("").replace(/[^a-z]/g, "").replaceAll("rn", "m").replaceAll("vv", "w");
}

/**
 * One letter dropped, added or swapped with its neighbor, or in a long name one wrong letter. Expects two different
 * words.
 */
function isOneSlipAway(a: string, b: string): boolean {
  let start = 0;
  while (start < a.length && a[start] === b[start]) start += 1;
  let end = 0;
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end += 1;
  const [leftA, leftB] = [a.slice(start, a.length - end), b.slice(start, b.length - end)];

  if (leftA.length + leftB.length === 1) {
    const extra = leftA || leftB;
    const longer = a.length > b.length ? a : b;
    const repeated = longer[start - 1] === extra;
    // "Canvas" is not "Canva": a letter added at the very end usually makes another word.
    return repeated || (end > 0 && longer.length > SHORTEST_NAME + 1);
  }
  if (leftA.length === 1 && leftB.length === 1) return Math.min(a.length, b.length) >= LONG_NAME && end > 0;
  return leftA.length === 2 && leftB.length === 2 && leftA[0] === leftB[1] && leftA[1] === leftB[0];
}
