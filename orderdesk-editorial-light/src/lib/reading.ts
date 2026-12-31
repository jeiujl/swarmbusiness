"use client";

import { useEffect, useMemo, useSyncExternalStore } from "react";
import { RFQS } from "@/data/rfqs";
import { hasBeenRead, seedIsReady, unopened } from "@/lib/desk";
import { useNow } from "@/lib/hooks";
import {
  docOf,
  openOrder,
  useDesk,
  workOf,
  type OpenOrder,
  type OrderInputs,
} from "@/lib/store";

/**
 * Reading many documents without freezing the page. The engine takes a few
 * milliseconds each, so they are read in short slices, and the browser can paint
 * and answer the keyboard in between.
 */

const SLICE_MS = 8;

type IsRead = (state: OrderInputs, docId: string) => boolean;

/** True when openOrder has nothing left to read for this document. */
const alreadyRead: IsRead = (state, docId) => {
  const doc = docOf(state, docId);
  if (!doc) return true;
  if (!state.work[docId] && !seedIsReady(docId)) return false;
  return hasBeenRead(doc, workOf(state, docId) ?? unopened(state.book), state.floors, state.book);
};

const listeners = new Set<() => void>();
// Replaced after every slice, so whatever was worked out from the old one is worked out again.
let isRead: IsRead = (...args) => alreadyRead(...args);

function announce() {
  isRead = (...args) => alreadyRead(...args);
  listeners.forEach((listener) => listener());
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

function schedule(run: () => void, whenIdle: boolean): () => void {
  if (whenIdle && typeof requestIdleCallback === "function") {
    const handle = requestIdleCallback(run, { timeout: 1500 });
    return () => cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(run, whenIdle ? 60 : 0);
  return () => window.clearTimeout(handle);
}

/** Reads what has not been read yet, a slice at a time. Returns a function that stops it. */
export function readAhead(docIds: string[], whenIdle = false): () => void {
  const queue = [...docIds];
  let cancel = () => {};
  const slice = () => {
    const until = performance.now() + SLICE_MS;
    let news = false;
    while (queue.length > 0 && performance.now() < until) {
      const docId = queue.shift()!;
      const state = useDesk.getState();
      if (alreadyRead(state, docId)) continue;
      openOrder(state, docId);
      news = true;
    }
    if (queue.length > 0) cancel = schedule(slice, whenIdle);
    if (news) announce();
  };
  cancel = schedule(slice, whenIdle);
  return () => cancel();
}

/** Reads every seed request while nothing else is going on, so lists open warm. */
export const primeDesk = (): (() => void) => readAhead(RFQS.map((rfq) => rfq.id), true);

/**
 * Many documents as orders, in the same order, filled in as they are read. Null
 * means not read yet. Memoize the ids. Ask for whenIdle when the list is not what
 * the person is looking at.
 */
export function useOpenOrders(docIds: string[], whenIdle = false): (OpenOrder | null)[] {
  const docs = useDesk((s) => s.docs);
  const work = useDesk((s) => s.work);
  const floors = useDesk((s) => s.floors);
  const book = useDesk((s) => s.book);
  const quotes = useDesk((s) => s.quotes);
  const now = useNow();
  const known = useSyncExternalStore(
    subscribe,
    () => isRead,
    () => isRead,
  );

  useEffect(() => {
    if (!now) return;
    const state = { docs, work, floors, book, quotes };
    const unread = docIds.filter((id) => !alreadyRead(state, id));
    return unread.length > 0 ? readAhead(unread, whenIdle) : undefined;
  }, [docIds, docs, work, floors, book, quotes, now, whenIdle]);

  return useMemo(() => {
    const state = { docs, work, floors, book, quotes };
    return docIds.map((id) => (now && known(state, id) ? openOrder(state, id) : null));
  }, [docIds, docs, work, floors, book, quotes, now, known]);
}
