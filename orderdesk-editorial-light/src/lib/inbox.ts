"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { create } from "zustand";
import { RFQS } from "@/data/rfqs";
import { findRfq } from "@/lib/documents";
import { daysBetween } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { readinessLabel } from "@/lib/labels";
import { quotable } from "@/lib/order";
import { useOpenOrders } from "@/lib/reading";
import {
  docOf,
  openOrder,
  personOf,
  useDesk,
  useMe,
  type DeskState,
  type OpenOrder,
} from "@/lib/store";
import type { SourceDoc } from "@/lib/types";

/** The inbox as a list: what is in it, where each request stands, and what to do next. */

export type Standing =
  /** Someone at the desk has the next move. */
  | "todo"
  /** A manager has the next move. */
  | "waiting"
  /** Quoted. */
  | "approved"
  /** Not a request for parts. */
  | "aside";

export interface InboxRow {
  id: string;
  doc: SourceDoc;
  /** Person id. */
  owner: string;
  standing: Standing;
  /** Null until the request has been read. Everything above is known before that. */
  open: OpenOrder | null;
}

export function standingOf(open: OpenOrder): Standing {
  if (open.work.setAside) return "aside";
  if (open.work.approved) return "approved";
  return open.readiness.kind === "waiting" ? "waiting" : "todo";
}

/** Where a request stands, in the words used on every screen. */
export const standingLabel = ({ standing, open }: Pick<InboxRow, "standing" | "open">): string =>
  standing === "aside"
    ? "Not a request"
    : standing === "approved"
      ? "Approved"
      : open
        ? readinessLabel(open.readiness)
        : "To do";

/** Days until it is needed. 0 is today, below 0 is late, null when they did not say. */
export function daysLeft(open: OpenOrder, now: Date): number | null {
  const needBy = open.result.header.needBy?.value;
  return needBy ? daysBetween(now, needBy) : null;
}

/** 0: due today or late, or a rush with no date. 1: due tomorrow, or any other rush. 2: the rest. 3: no parts in it. */
export function urgency(open: OpenOrder, now: Date): 0 | 1 | 2 | 3 {
  if (quotable(open.order.lines).length === 0 && open.result.lines.length === 0) return 3;
  const days = daysLeft(open, now);
  const rush = open.result.header.rush != null;
  if (days == null) return rush ? 0 : 2;
  if (days <= 0) return 0;
  return days === 1 || rush ? 1 : 2;
}

const STANDING_ORDER: Record<Standing, number> = { todo: 0, waiting: 1, approved: 2, aside: 3 };

/**
 * What to work on next comes first: what is due soonest, then whoever has waited
 * longest. Everything that needs nobody is below that, newest first.
 */
export function byNextToDo(now: Date): (a: InboxRow, b: InboxRow) => number {
  return (a, b) => {
    const standing = STANDING_ORDER[a.standing] - STANDING_ORDER[b.standing];
    if (standing !== 0) return standing;
    const oldestFirst = a.doc.receivedAt.localeCompare(b.doc.receivedAt);
    if (a.standing !== "todo" || !a.open || !b.open) return -oldestFirst;
    const rank = urgency(a.open, now) - urgency(b.open, now);
    if (rank !== 0) return rank;
    const due = (daysLeft(a.open, now) ?? 99) - (daysLeft(b.open, now) ?? 99);
    return due || oldestFirst;
  };
}

/** One row, from what is known without reading the request, and from the order once it has been. */
function rowFor(
  { docs, work, personId }: Pick<DeskState, "docs" | "work" | "personId">,
  id: string,
  open: OpenOrder | null,
): InboxRow {
  const mark = work[id];
  const rfq = findRfq(id);
  const filed = mark ? mark.approved : rfq?.quoted != null;
  return {
    id,
    doc: docOf({ docs }, id)!,
    owner: mark?.owner ?? rfq?.owner ?? personId,
    standing: open ? standingOf(open) : mark?.setAside ? "aside" : filed ? "approved" : "todo",
    open,
  };
}

/** Every document on the desk, pasted ones included. Empty until hydrated. */
export function useInbox(whenIdle = false): InboxRow[] {
  const docs = useDesk((s) => s.docs);
  const work = useDesk((s) => s.work);
  const personId = useDesk((s) => s.personId);
  const now = useNow();
  const ids = useMemo(
    () => (now ? [...docs.map((doc) => doc.id), ...RFQS.map((rfq) => rfq.id)] : []),
    [docs, now],
  );
  const orders = useOpenOrders(ids, whenIdle);
  return useMemo(
    () => ids.map((id, i) => rowFor({ docs, work, personId }, id, orders[i])),
    [ids, orders, work, docs, personId],
  );
}

/** Whose requests a person sees first: a rep their own, a manager everyone's. */
export const isMine = (row: InboxRow, me: { id: string; role: string }): boolean =>
  me.role === "manager" || row.owner === me.id;

/* ------------------------------------------------------------------ */
/* Moving from one request to the next                                 */
/* ------------------------------------------------------------------ */

const useShown = create<{ ids: string[] | null }>(() => ({ ids: null }));

/** The inbox says what it is showing, so previous and next on the workbench follow the same list. */
export const rememberShown = (ids: string[]) => useShown.setState({ ids });
export const forgetShown = () => useShown.setState({ ids: null });

export interface Neighbours {
  previous: string | null;
  next: string | null;
  /** The next one after this that still needs somebody. */
  nextToDo: string | null;
}

export function neighboursIn(ids: string[], docId: string, stillToDo: (id: string) => boolean): Neighbours {
  const at = ids.indexOf(docId);
  const around = [...ids.slice(at + 1), ...ids.slice(0, Math.max(at, 0))];
  return {
    previous: ids[at - 1] ?? null,
    next: ids[at + 1] ?? null,
    nextToDo: around.find(stillToDo) ?? null,
  };
}

/** The requests either side of this one, in the order the inbox last showed them. */
export function useNeighbours(docId: string | null): Neighbours {
  const shown = useShown((s) => s.ids);
  const rows = useInbox(true);
  const me = useMe();
  const now = useNow();
  return useMemo(() => {
    if (!docId || !now) return { previous: null, next: null, nextToDo: null };
    const standing = new Map(rows.map((row) => [row.id, row.standing]));
    const inOrder = () => [...rows].sort(byNextToDo(now));
    const ids = shown?.includes(docId)
      ? shown.filter((id) => standing.has(id))
      : inOrder()
          .filter((row) => row.id === docId || (row.standing === "todo" && isMine(row, me)))
          .map((row) => row.id);
    return neighboursIn(ids, docId, (id) => standing.get(id) === "todo");
  }, [docId, now, shown, rows, me]);
}

/**
 * The requests still to be done, next one first, for whoever is signed in. The same
 * order the inbox opens with. Browser only.
 */
export function queueIds(state: DeskState, now: Date): string[] {
  const me = personOf(state);
  const ids = [...state.docs.map((doc) => doc.id), ...RFQS.map((rfq) => rfq.id)];
  return ids
    .filter((id) => {
      const mark = state.work[id];
      return mark ? !mark.approved && !mark.setAside : !findRfq(id)?.quoted;
    })
    .map((id) => rowFor(state, id, openOrder(state, id)))
    .filter((row) => row.standing === "todo" && isMine(row, me))
    .sort(byNextToDo(now))
    .map((row) => row.id);
}

/** Opens any document where it lives: a seed request at its own address, a pasted one on the workbench. */
export function useGoTo(): (docId: string) => void {
  const router = useRouter();
  return useCallback(
    (docId: string) => {
      const state = useDesk.getState();
      const doc = docOf(state, docId);
      if (!doc) return;
      if (doc.origin === "rfq") return router.push(`/rfq/${docId}`);
      state.open(doc);
      router.push("/");
    },
    [router],
  );
}
