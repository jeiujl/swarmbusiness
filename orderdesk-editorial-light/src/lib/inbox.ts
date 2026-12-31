"use client";

import { useRouter } from "next/navigation";
import { useCallback, useMemo } from "react";
import { create } from "zustand";
import { RFQS } from "@/data/rfqs";
import { calledOffIn } from "@/lib/called-off";
import { findRfq } from "@/lib/documents";
import { daysBetween, percent, unitMoney } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { pricingLabel, readinessLabel } from "@/lib/labels";
import { answerLabel, outcomeOf } from "@/lib/named-quote";
import { leftOver, numberLabel } from "@/lib/no-parts";
import { quotable } from "@/lib/order";
import { useOpenOrders } from "@/lib/reading";
import {
  docOf,
  openOrder,
  personOf,
  useDesk,
  useMe,
  useQuotes,
  type DeskState,
  type OpenOrder,
} from "@/lib/store";
import type { IssueCode, Quote, SourceDoc, WorkingLine } from "@/lib/types";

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
  /** What it says about a quote of ours, or what became of it for one. Null for any other message. */
  answer?: Attention | null;
}

export function standingOf(open: OpenOrder): Standing {
  if (open.work.setAside) return "aside";
  if (open.work.approved) return "approved";
  return open.readiness.kind === "waiting" ? "waiting" : "todo";
}

/** Whether nothing was decided on an order since it was last looked at. One that nobody opened has no work on file yet. */
export const isUntouched = ({ doc, work }: Pick<OpenOrder, "doc" | "work">): boolean =>
  openOrder(useDesk.getState(), doc.id)?.work === work;

/** Why somebody should think twice about an order. It never stops one. */
export interface Attention {
  label: string;
  detail: string;
}

/** What is to be said about the account of an order that has nothing left to settle on its lines. Null when there is nothing. */
export function attentionOn({ order, readiness }: Pick<OpenOrder, "order" | "readiness">): Attention | null {
  if (readiness.kind !== "ready" && readiness.kind !== "partial") return null;
  const hold = order.notices.find(({ kind }) => kind === "credit-hold");
  if (hold) return { label: "On credit hold", detail: hold.note };
  return order.customer ? null : { label: "No account on file", detail: pricingLabel(null) };
}

/** The same for a row of the list, where a part to source or to ask about has the first word. */
export const attentionIn = ({ standing, open, answer }: Pick<InboxRow, "standing" | "open" | "answer">) =>
  standing === "todo" && !answer && open?.readiness.kind === "ready" ? attentionOn(open) : null;

/** A message about a quote of ours goes by what it says of that, and out of the queue by what became of it. */
export function answerOn(open: OpenOrder | null, standing: Standing, quotes: Quote[]): Attention | null {
  if (!open) return null;
  if (standing === "todo") return answerLabel(open, quotes) ?? numberLabel(open);
  const became = standing === "aside" ? outcomeOf(open, quotes) : null;
  return became ? { label: became, detail: "" } : null;
}

/** They took all of it back, or call an earlier order off, which is nothing to check line by line. Null once somebody said yes or no to that. */
function takenBackIn(open: OpenOrder): Attention | null {
  const { order: { lines }, readiness } = open;
  const off = readiness.kind === "empty" && calledOffIn(open);
  if (off) return { label: "Called off", detail: `\u201c${off.words}\u201d` };
  const words = readiness.kind === "look" && lines.every(({ removed }) => removed) && lines.find(({ leftOff }) => leftOff)?.leftOff;
  return words ? { label: "Taken back", detail: `\u201c${words.text}\u201d` } : null;
}

/** Where a request stands, in the words used on every screen. */
export const standingLabel = (row: Pick<InboxRow, "standing" | "open" | "answer">): string =>
  row.answer
    ? row.answer.label
    : row.standing === "aside"
    ? "Not a request"
    : row.standing === "approved"
      ? "Approved"
      : row.open
        ? ((attentionIn(row) ?? takenBackIn(row.open))?.label ?? (hasParts(row.open) ? readinessLabel(row.open.readiness) : "No parts in it"))
        : "To do";

const readyToFix = (lines: WorkingLine[], codes: IssueCode[]) =>
  quotable(lines).filter((line) =>
    line.issues.some((issue) => issue.severity === "stop" && codes.includes(issue.code)),
  );

/** "Line 2", "Lines 2 and 5", "Lines 2, 5 and 3 more" */
function lineList(lines: WorkingLine[], ids: string[]): string {
  const at = ids.map((id) => lines.findIndex((line) => line.id === id) + 1);
  if (at.length === 1) return `Line ${at[0]}`;
  if (at.length <= 3) return `Lines ${at.slice(0, -1).join(", ")} and ${at.at(-1)}`;
  return `Lines ${at.slice(0, 2).join(", ")} and ${at.length - 2} more`;
}

/** What is behind the label: which fixes, which lines, what price, which quote. */
export function standingDetail({ standing, open, answer }: Pick<InboxRow, "standing" | "open" | "answer">): string | null {
  if (!open || standing === "aside") return null;
  if (standing === "approved") return open.work.quoteId;
  if (answer) return answer.detail;
  const { lines, totals } = open.order;
  const { readiness } = open;
  switch (readiness.kind) {
    case "ready":
      return attentionIn({ standing, open })?.detail ?? `${percent(totals.marginPct)} margin`;
    case "fixes": {
      const short = readyToFix(lines, ["short-stock", "late"]);
      const under = readyToFix(lines, ["below-floor", "below-cost"]);
      if (short.length + under.length === 1) {
        return short.length === 1 ? `${short[0].sku!.mpn} is short` : `${under[0].sku!.mpn} is under the floor`;
      }
      return [short.length > 0 && `${short.length} short`, under.length > 0 && `${under.length} under the floor`]
        .filter(Boolean)
        .join(", ");
    }
    case "partial":
    case "look":
      return takenBackIn(open)?.detail ?? lineList(lines, readiness.lineIds);
    case "waiting": {
      const line = lines.find((l) => l.id === readiness.lineIds[0])!;
      return `${unitMoney(line.unitPrice)} for ${line.sku!.mpn}`;
    }
    case "empty": {
      const { words } = leftOver(open);
      return takenBackIn(open)?.detail ?? (words ? `\u201c${words}\u201d` : null);
    }
  }
}

/** Two weeks after its day a request is no longer late. It is an old mail, or the job went on without us. */
const LATE_FOR = 14;

/** Days until it is needed. 0 is today, below 0 is late. Null when they gave no day, or one that is long over. */
export function daysLeft(open: OpenOrder, now: Date): number | null {
  const needBy = open.result.header.needBy?.value;
  const days = needBy ? daysBetween(now, needBy) : null;
  return days !== null && days >= -LATE_FOR ? days : null;
}

/** Lines were found in it. False for a thank-you note or an invoice question. */
export const hasParts = ({ result }: OpenOrder): boolean => result.lines.length > 0;

/** The morning run's address. Without ids it takes what is to do for whoever opens it. */
export const runHref = (ids: string[] = []): string =>
  ids.length > 0 ? `/inbox/run?ids=${ids.join(",")}` : "/inbox/run";

/** 0: due today or late, or a rush with no date. 1: due tomorrow, or any other rush. 2: the rest. 3: no parts in it. */
export function urgency(open: OpenOrder, now: Date): 0 | 1 | 2 | 3 {
  if (!hasParts(open)) return 3;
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
    // An order they have placed waits for nothing but us.
    const answers = Number(!a.answer) - Number(!b.answer);
    if (answers !== 0) return answers;
    const rank = urgency(a.open, now) - urgency(b.open, now);
    if (rank !== 0) return rank;
    const due = (daysLeft(a.open, now) ?? 99) - (daysLeft(b.open, now) ?? 99);
    return due || oldestFirst;
  };
}

export type Group = "answers" | "now" | "soon" | "later" | "no-parts" | "waiting" | "approved" | "aside" | "unread";

/** The heading a request comes under when the inbox is in its usual order. */
export function groupOf({ standing, open, answer }: Pick<InboxRow, "standing" | "open" | "answer">, now: Date): Group {
  if (standing !== "todo") return standing;
  if (answer) return "answers";
  return open ? (["now", "soon", "later", "no-parts"] as const)[urgency(open, now)] : "unread";
}

const GROUP_LABEL: Record<Group, string> = {
  answers: "Answers to a quote",
  now: "Needed today",
  soon: "Needed tomorrow, or marked rush",
  later: "No rush",
  "no-parts": "No parts in these",
  waiting: "Waiting on a manager",
  approved: "Approved",
  aside: "Set aside",
  unread: "Not read yet",
};

/** Work with a date is not "No rush", however far off it is. */
export const groupLabel = (group: Group, rows: Pick<InboxRow, "open">[], now: Date): string =>
  group === "later" && rows.some(({ open }) => open && daysLeft(open, now) !== null) ? "Later" : GROUP_LABEL[group];

const lastRows = new WeakMap<SourceDoc, InboxRow>();

/**
 * One row, from what is known without reading the request, and from the order once
 * it has been. The same object until something about it changes.
 */
function rowFor(
  { docs, work, personId }: Pick<DeskState, "docs" | "work" | "personId">,
  id: string,
  open: OpenOrder | null,
  quotes: Quote[] = [],
): InboxRow {
  const mark = work[id];
  const rfq = findRfq(id);
  const filed = mark ? mark.approved : rfq?.quoted != null;
  const doc = docOf({ docs }, id)!;
  const owner = mark?.owner ?? rfq?.owner ?? personId;
  const standing = open ? standingOf(open) : mark?.setAside ? "aside" : filed ? "approved" : "todo";
  const answer = answerOn(open, standing, quotes);
  const last = lastRows.get(doc);
  const saysTheSame = last?.answer?.label === answer?.label && last?.answer?.detail === answer?.detail;
  if (last && last.owner === owner && last.standing === standing && last.open === open && saysTheSame) return last;
  const row: InboxRow = { id, doc, owner, standing, open, answer };
  lastRows.set(doc, row);
  return row;
}

/** Every document id on the desk. The ones still to be done come first, so they are read first. */
export const everyId = (docs: SourceDoc[]): string[] => [
  ...docs.map((doc) => doc.id),
  ...RFQS.filter((rfq) => !rfq.quoted).map((rfq) => rfq.id),
  ...RFQS.filter((rfq) => rfq.quoted).map((rfq) => rfq.id),
];

/** Every document on the desk, pasted ones included. Empty until hydrated. */
export function useInbox(whenIdle = false): InboxRow[] {
  const docs = useDesk((s) => s.docs);
  const work = useDesk((s) => s.work);
  const personId = useDesk((s) => s.personId);
  const quotes = useQuotes();
  const now = useNow();
  const ids = useMemo(() => (now ? everyId(docs) : []), [docs, now]);
  const orders = useOpenOrders(ids, whenIdle);
  return useMemo(
    () => ids.map((id, i) => rowFor({ docs, work, personId }, id, orders[i], quotes)),
    [ids, orders, work, docs, personId, quotes],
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

/** Not quoted and not set aside, as far as can be told without reading it. */
export function isOpen(state: Pick<DeskState, "work">, docId: string): boolean {
  const mark = state.work[docId];
  return mark ? !mark.approved && !mark.setAside : !findRfq(docId)?.quoted;
}

/** Everything still open on the desk, whoever it belongs to. */
export const openIds = (state: Pick<DeskState, "docs" | "work">): string[] =>
  everyId(state.docs).filter((id) => isOpen(state, id));

/** Everything still open for whoever is signed in, longest wait first. Reads nothing, so it costs nothing. */
function newIds(state: DeskState): string[] {
  const me = personOf(state);
  return openIds(state)
    .map((id) => rowFor(state, id, null))
    .filter((row) => isMine(row, me))
    .sort((a, b) => a.doc.receivedAt.localeCompare(b.doc.receivedAt))
    .map((row) => row.id);
}

/**
 * What a run without a list of its own takes: every request whose next move is
 * this person's. A rep cannot move one that waits on a manager, so theirs is the
 * count beside Inbox. A manager is the one it waits for. Browser only.
 */
export function runIds(state: DeskState): string[] {
  const ids = newIds(state);
  if (personOf(state).role === "manager") return ids;
  return ids.filter((id) => rowFor(state, id, openOrder(state, id)).standing === "todo");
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
