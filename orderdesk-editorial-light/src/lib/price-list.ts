"use client";

import { create } from "zustand";
import { DEMO_BOOK, indexBook, type BookIndex } from "@/lib/book";
import { box, parsed } from "@/lib/saved";
import { isRecord, isSku } from "@/lib/saved-check";
import { isOnCopy, useDesk } from "@/lib/store";
import type { Sku } from "@/lib/types";

/**
 * Which price file is in use, in words, and what it changed. The catalog itself
 * lives in the store; this remembers where it came from and what was there before.
 *
 * What the files changed and added is saved in this browser, apart from the desk,
 * so that a very long one can never keep the desk from being saved. It lasts
 * until the import is undone or the demo is reset.
 */

export interface PriceList {
  /** The catalog it made. */
  book: BookIndex;
  /** File name, or what stands in for one when the rows were pasted. */
  name: string;
  /** ISO time. */
  at: string;
  changed: number;
  added: number;
  /** What was in use until then. */
  before: BookIndex;
}

const usePriceLists = create<{ last: PriceList | null }>(() => ({ last: null }));

/* ------------------------------------------------------------------ */
/* What is saved                                                       */
/* ------------------------------------------------------------------ */

const KEY = "orderdesk-prices";
const kept = box("localStorage", true);

/** What an item says that the demo's own does not. All of it, for one the demo does not have. */
function changesTo(sku: Sku): Partial<Sku> {
  const ours = DEMO_BOOK.sku(sku.id);
  if (!ours) return sku;
  const fields = Object.entries(sku).filter(([field, value]) => JSON.stringify(value) !== JSON.stringify(ours[field as keyof Sku]));
  return { id: sku.id, ...Object.fromEntries(fields) };
}

function write({ book, name, at, changed, added }: PriceList): string {
  const items = book.skus.filter((sku) => DEMO_BOOK.sku(sku.id) !== sku).map(changesTo);
  return JSON.stringify({ version: book.version, name, at, changed, added, items });
}

/** Null when it cannot be used. An item that makes no sense is left out, and the demo's stands. */
function read(text: string | null): PriceList | null {
  const saved = parsed(text);
  if (!isRecord(saved) || !Array.isArray(saved.items)) return null;
  const { version, name, at, changed, added, items } = saved;
  if (typeof version !== "string" || typeof name !== "string" || typeof at !== "string" || Number.isNaN(Date.parse(at))) return null;
  const skus = new Map(DEMO_BOOK.skus.map((sku) => [sku.id, sku]));
  for (const item of items) {
    if (!isRecord(item)) continue;
    const whole = { ...skus.get(String(item.id)), ...item };
    if (isSku(whole)) skus.set(whole.id, whole);
  }
  return {
    book: indexBook({ version, skus: [...skus.values()], customers: DEMO_BOOK.customers, ours: DEMO_BOOK.ours }),
    name,
    at,
    changed: Number(changed) || 0,
    added: Number(added) || 0,
    before: DEMO_BOOK,
  };
}

/** What this tab last read or wrote there. */
let text: string | null = null;

/** Follows what is saved: after a reload, and when another tab has changed it. */
function catchUp() {
  const saved = kept.get(KEY);
  if (saved === text) return;
  text = saved;
  show(read(saved));
}

/* ------------------------------------------------------------------ */
/* In use                                                              */
/* ------------------------------------------------------------------ */

function show(list: PriceList | null) {
  usePriceLists.setState({ last: list });
  useDesk.getState().setBook(list?.book ?? null);
}

/** The prices behind the ones tried out in a show. Null when none were. */
let own: { list: PriceList | null } | null = null;

/** Puts prices to use, and says whether they will be back after the tab is closed. */
function change(list: PriceList | null): boolean {
  const { last } = usePriceLists.getState();
  show(list);
  if (isOnCopy()) {
    own ??= { list: last };
    return false;
  }
  const next = list && write(list);
  if (next !== null && kept.set(KEY, next)) {
    text = next;
    return true;
  }
  // The ones from before would come back in their place.
  kept.remove(KEY);
  text = null;
  return next === null;
}

/** Prices everything from a new catalog from now on. kept is false when it goes with the tab. */
export function startUsing(list: PriceList): { undo: () => void; kept: boolean } {
  const { last } = usePriceLists.getState();
  return { kept: change(list), undo: () => change(last?.book === list.before ? last : null) };
}

/** Drops every import. Returns how to have the prices back that were in use. */
export function backToDemoCatalog(): () => void {
  const { last } = usePriceLists.getState();
  change(null);
  return () => void change(last);
}

/** Whether going back to an earlier catalog moves a cost, and a floor with it. */
export const costsDiffer = (now: BookIndex, earlier: BookIndex): boolean =>
  earlier.skus.some(({ id, cost }) => now.sku(id)?.cost !== cost);

/** After a show: the prices from before it, or what another tab has imported since. */
export function backToOwnPrices() {
  if (own) show(own.list);
  own = null;
  catchUp();
}

/** For starting the demo over, also in the middle of a show. */
export function forgetPrices() {
  own = null;
  kept.remove(KEY);
  text = null;
  show(null);
}

/** The price file behind the catalog in use. Null when it is the one the demo came with. */
export function usePriceList(): PriceList | null {
  const book = useDesk((s) => s.book);
  const last = usePriceLists((s) => s.last);
  return book.version !== DEMO_BOOK.version && last?.book === book ? last : null;
}

if (typeof window !== "undefined") {
  catchUp();
  window.addEventListener("storage", ({ key }) => {
    if (key === KEY && !isOnCopy()) catchUp();
  });
}
