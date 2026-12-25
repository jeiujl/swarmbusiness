"use client";

import { create } from "zustand";
import { DEMO_BOOK, type BookIndex } from "@/lib/book";
import { useDesk } from "@/lib/store";

/**
 * Which price file is in use, in words. The catalog itself lives in the store;
 * this remembers where it came from and what was there before. Neither is saved:
 * an imported catalog lasts until the tab closes.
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

/** Prices everything from a new catalog from now on. Returns how to go back. */
export function startUsing(list: PriceList): () => void {
  usePriceLists.setState({ last: list });
  useDesk.getState().setBook(list.book);
  return () => useDesk.getState().setBook(list.before);
}

export const backToDemoCatalog = () => useDesk.getState().setBook(null);

/** The price file behind the catalog in use. Null when it is the one the demo came with. */
export function usePriceList(): PriceList | null {
  const book = useDesk((s) => s.book);
  const last = usePriceLists((s) => s.last);
  return book.version !== DEMO_BOOK.version && last?.book === book ? last : null;
}
