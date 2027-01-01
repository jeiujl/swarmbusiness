import { bare } from "@/lib/engine/text";
import type { Sku } from "@/lib/types";

/**
 * Every number an item can be asked for by, compared without dashes, spaces or
 * capitals, and the ways a number gets damaged on its way to us: a scan that
 * reads O as 0, a doubled key, a dropped letter.
 */

export interface PartEntry {
  /** Position of the item in the book. */
  item: number;
  kind: "mpn" | "house" | "cross" | "alias";
  brand: string;
  /** The number as its maker prints it. */
  printed: string;
}

/**
 * Exact, damaged on the way to us, another number but for one character, or only
 * a piece of the number.
 */
/** The beginning of a number that leaves nothing open when only one goes on from there. */
const PLAIN_START = 6;

export type PartReading = "exact" | "repaired" | "changed" | "longer" | "piece";

export interface PartHit extends Omit<PartEntry, "kind"> {
  /** "words" is no number at all, but our own description of the item. */
  kind: PartEntry["kind"] | "words";
  how: PartReading;
  /** How sure the number alone makes us, 0 to 100. */
  sure: number;
}

const EXACT_SURE = { mpn: 98, house: 99, cross: 95, alias: 95 } as const;

const LOOK_ALIKES: Record<string, string> = { O: "0", Q: "0", D: "0", I: "1", L: "1", S: "5", B: "8", Z: "2", G: "6" };
const skeleton = (key: string) => key.replace(/[OQDILSBZG]/g, (ch) => LOOK_ALIKES[ch]);
/** A bad scan gets some characters of a number wrong. When it is most of them, two numbers only happen to look alike. */
const isMostlySwapped = (written: string, key: string) => [...key].filter((ch, i) => ch !== written[i]).length * 2 > key.length;
/** FLNR030 and FLNR30 are the same fuse. */
const unpadded = (key: string) => key.replace(/(^|\D)0+(?=\d)/g, "$1");

const hasDigit = (key: string) => /\d/.test(key);
const hasLetter = (key: string) => /[A-Z]/.test(key);
const isDigit = (ch: string | undefined) => ch !== undefined && ch >= "0" && ch <= "9";

/** Numbers of up to four figures are also quantities, years and house numbers. */
export const isWeakKey = (key: string) => (hasDigit(key) ? !hasLetter(key) && key.length < 5 : key.length < 5);

/** Slang that is a number of its own: "lc1d09", "6205 2rs". */
const ALIAS_NUMBER = /^(?:[a-z]+[\d/.-]*\d[\w/.-]*|\d{4,}[ -]?\d[a-z]{1,3})$/i;

const SLIP_MIN = 5;
const SLIP_MAX = 26;
/** Beyond this many items, a piece of a number says too little. */
const MANY = 12;

function addTo<T>(map: Map<string, T[]>, key: string, value: T) {
  const list = map.get(key);
  if (!list) map.set(key, [value]);
  else if (!list.includes(value)) list.push(value);
}

const without = (key: string, i: number) => key.slice(0, i) + key.slice(i + 1);

/** Index of the first of some sorted strings at or after another. */
function seek(sorted: string[], key: string): number {
  let low = 0;
  let high = sorted.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sorted[middle] < key) low = middle + 1;
    else high = middle;
  }
  return low;
}

/** A letter typed twice, or one of a pair left out. */
const DOUBLED = 88;

/**
 * How sure we are that `written` is `key` with one slip, or 0. A different digit
 * is a different part. Two digits the wrong way round, or one too many, are only
 * believable in a long number.
 */
function slipSure(written: string, key: string): number {
  let i = 0;
  while (i < written.length && i < key.length && written[i] === key[i]) i++;
  const long = key.length >= 8;
  if (written.length === key.length) {
    const swapped = written[i] === key[i + 1] && written[i + 1] === key[i] && written.slice(i + 2) === key.slice(i + 2);
    if (swapped) return isDigit(key[i]) && isDigit(key[i + 1]) ? (long || /\d{4}/.test(key) ? 74 : 45) : 86;
    return written.slice(i + 1) !== key.slice(i + 1) || isDigit(written[i]) || isDigit(key[i]) ? 0 : 72;
  }
  const [more, less] = written.length > key.length ? [written, key] : [key, written];
  // A number that stops one short is handled as the start of one.
  if (without(more, i) !== less || (more === key && i === less.length)) return 0;
  const doubled = more[i] === more[i - 1] || more[i] === more[i + 1];
  if (isDigit(more[i])) return doubled ? (long ? 82 : 74) : long ? 60 : 0;
  return doubled ? DOUBLED : more === key ? 82 : 80;
}

export class PartNumbers {
  private readonly exact = new Map<string, PartEntry[]>();
  private readonly byPadding = new Map<string, string[]>();
  private readonly byLook = new Map<string, string[]>();
  /** What the numbers look like, in order. */
  private readonly looks: string[];
  /** Numbers by what is left when one character is taken out. */
  private readonly near = new Map<string, string[]>();
  private readonly sorted: string[];

  constructor(skus: Sku[]) {
    skus.forEach((sku, item) => {
      this.add(sku.mpn, { item, kind: "mpn", brand: sku.brand, printed: sku.mpn });
      this.add(sku.id, { item, kind: "house", brand: sku.brand, printed: sku.id });
      for (const { brand, mpn } of sku.replaces) this.add(mpn, { item, kind: "cross", brand, printed: mpn });
      for (const alias of sku.aliases) {
        if (alias.length > 3 && ALIAS_NUMBER.test(alias)) {
          this.add(alias, { item, kind: "alias", brand: sku.brand, printed: alias });
        }
      }
    });
    this.sorted = [...this.exact.keys()].sort();
    for (const key of this.sorted) this.learnSlips(key);
    this.looks = [...this.byLook.keys()].sort();
  }

  private add(number: string, entry: PartEntry) {
    const key = bare(number);
    if (key.length < 2) return;
    const known = this.exact.get(key);
    if (!known) this.exact.set(key, [entry]);
    else if (!known.some((e) => e.item === entry.item)) known.push(entry);
  }

  private learnSlips(key: string) {
    if (!hasDigit(key)) return;
    addTo(this.byPadding, unpadded(key), key);
    if (!hasLetter(key)) return;
    addTo(this.byLook, skeleton(key), key);
    // Our own item numbers repeat the maker's, and nobody types them from memory.
    if (key.length < SLIP_MIN || key.length > SLIP_MAX || this.exact.get(key)!.every((e) => e.kind === "house")) return;
    addTo(this.near, key, key);
    for (let i = 0; i < key.length; i++) if (key[i] !== key[i - 1]) addTo(this.near, without(key, i), key);
  }

  /** The items that go by exactly this number. */
  find(key: string): PartHit[] | null {
    const entries = this.exact.get(key);
    return entries ? entries.map((entry) => ({ ...entry, how: "exact", sure: EXACT_SURE[entry.kind] })) : null;
  }

  has(key: string): boolean {
    return this.exact.has(key);
  }

  /** Whether any number begins like this. */
  begins(start: string): boolean {
    return this.sorted[seek(this.sorted, start)]?.startsWith(start) ?? false;
  }

  /**
   * The items a number could stand for once one slip is undone, best first, each
   * item once. The surest kind of slip is looked for first and the others still
   * count, so a person can see what else it might have been.
   */
  repair(written: string): PartHit[] {
    const key = bare(written);
    if (key.length < 3 || key.length > 40 || !hasDigit(key)) return [];
    const hits = new Map<number, PartHit>();
    const add = (keys: Iterable<string>, how: PartReading, sure: number) => {
      for (const known of keys) {
        for (const entry of this.exact.get(known)!) {
          const before = hits.get(entry.item);
          if (!before || before.sure < sure) hits.set(entry.item, { ...entry, how, sure });
        }
      }
    };
    if (key.length === 3) {
      // "A4B" is an A48 belt with a bad scan. So short a number has nothing else to go by.
      add((this.byLook.get(skeleton(key)) ?? []).filter((known) => known[0] === key[0] && hasLetter(key[0])), "repaired", 85);
      return [...hits.values()];
    }
    if (hasLetter(key) || key.length > 4) {
      for (const known of this.byLook.get(skeleton(key)) ?? []) {
        if (isMostlySwapped(key, known)) add([known], "changed", 72);
        else add([known], "repaired", 94);
      }
    }
    add(this.byPadding.get(unpadded(key)) ?? [], "repaired", hits.size > 0 ? 60 : 95);
    if (hits.size === 0) {
      // A key hit twice is a slip. A letter more or less may be another part of the same family.
      for (const [known, sure] of this.oneSlip(key)) add([known], sure === DOUBLED ? "repaired" : "changed", sure);
      add(this.within(key), "longer", 80);
      const { starts, middles } = this.around(key);
      const behind = new Set([...starts].flatMap((known) => this.exact.get(known)!.map(({ item }) => item)));
      // "S8910U" is most of S8910U3000, and nothing else we have starts that way.
      add(starts, "piece", behind.size === 1 && key.length >= PLAIN_START && hasLetter(key) ? 95 : 86);
      add(middles, "piece", key.length >= 8 ? 78 : 66);
    }
    if (hits.size === 0) add(this.startsLike(skeleton(key)), "repaired", 76);
    return [...hits.values()].sort((a, b) => b.sure - a.sure);
  }

  private oneSlip(key: string): Map<string, number> {
    const found = new Map<string, number>();
    if (key.length < SLIP_MIN || key.length > SLIP_MAX || !hasLetter(key)) return found;
    for (let i = -1; i < key.length; i++) {
      for (const known of this.near.get(i < 0 ? key : without(key, i)) ?? []) {
        const sure = found.has(known) ? 0 : slipSure(key, known);
        if (sure > 0) found.set(known, sure);
      }
    }
    return found;
  }

  /** QO120CP: one of ours with a packing or colour code behind it. */
  private within(key: string): string[] {
    for (let end = key.length - 1; end >= Math.max(5, key.length - 4); end--) {
      // One figure more makes it a different number.
      if (isDigit(key[end - 1]) && isDigit(key[end])) continue;
      const start = key.slice(0, end);
      if (this.exact.has(start)) return [start];
    }
    return [];
  }

  /** The start of a number, read through a bad scan: 62O5-2R5 for 6205-2RSH. */
  private startsLike(look: string): string[] {
    const found: string[] = [];
    if (look.length < 6) return found;
    for (let i = seek(this.looks, look); this.looks[i]?.startsWith(look) && found.length <= MANY; i++) found.push(...this.byLook.get(this.looks[i])!);
    return found.length > MANY ? [] : found;
  }

  /** Numbers that begin with, or contain, what was written: LC1D18, 4110U. */
  private around(key: string): { starts: string[]; middles: string[] } {
    const none = { starts: [], middles: [] };
    if (!hasLetter(key) && key.length < 5) return none;
    const starts: string[] = [];
    for (let i = seek(this.sorted, key); this.sorted[i]?.startsWith(key); i++) {
      if (starts.length > MANY) return none;
      starts.push(this.sorted[i]);
    }
    if (starts.length > 0 || key.length < 5) return { starts, middles: [] };
    const middles = this.sorted.filter((known) => known.includes(key));
    return middles.length > MANY ? none : { starts, middles };
  }
}
