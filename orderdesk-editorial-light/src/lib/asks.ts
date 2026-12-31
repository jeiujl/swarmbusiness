"use client";

import { useMemo } from "react";
import { RFQS } from "@/data/rfqs";
import type { BookIndex } from "@/lib/book";
import type { Answer } from "@/lib/decisions";
import { contextsOf, orderTotals, workingLine } from "@/lib/order";
import { roundCents } from "@/lib/pricing";
import { useOpenOrders } from "@/lib/reading";
import { undoable, useDesk, type OpenOrder } from "@/lib/store";
import type { Customer, PriceException, Sku, WorkingLine } from "@/lib/types";

/** Requests to sell under the floor, gathered from every order on the desk. */

export interface Ask {
  /** "RFQ-2050:L3" */
  id: string;
  docId: string;
  lineId: string;
  open: OpenOrder;
  line: WorkingLine;
  exception: PriceException;
  /** The item, count, cost and floor the manager saw. While nobody has answered: how the line stands. */
  seen: Seen;
}

export interface Seen {
  sku: Sku;
  qty: number;
  cost: number;
  floorPrice: number;
}

/** An answer is about the line it was given on, whatever has become of that line since. */
export function seenOn(line: WorkingLine, exception: PriceException, book: BookIndex): Seen | null {
  const terms = exception.status === "waiting" ? undefined : exception.terms;
  const sku = terms && terms.skuId !== line.sku?.id ? (book.sku(terms.skuId) ?? line.sku) : line.sku;
  if (!sku || !(terms || line.price)) return null;
  const { cost, floorPrice } = terms ?? line.price!;
  return { sku, qty: terms?.qty ?? line.qty, cost, floorPrice };
}

/**
 * The asks on one order. One that nobody answered and that no longer matters,
 * because the price went back up or the line was left off, is not an ask.
 */
export function asksOn(open: OpenOrder): Ask[] {
  return open.order.lines.flatMap((line): Ask[] => {
    const exception = open.work.decisions[line.id]?.exception;
    if (!exception) return [];
    if (exception.status === "waiting") {
      const stands = line.issues.some((issue) => issue.code === "awaiting-approval");
      if (!stands || line.removed || open.work.setAside) return [];
    }
    const seen = seenOn(line, exception, open.ctx.book);
    if (!seen) return [];
    return [{ id: `${open.doc.id}:${line.id}`, docId: open.doc.id, lineId: line.id, open, line, exception, seen }];
  });
}

/** Lines under the floor that nobody has asked about, held or left off yet. What a manager granted or declined has been answered. */
export const unasked = ({ order, work }: Pick<OpenOrder, "order" | "work">): WorkingLine[] =>
  order.lines.filter(
    ({ id, removed, issues }) =>
      !removed &&
      issues.some(({ code, severity }) => severity === "stop" && (code === "below-floor" || code === "below-cost")) &&
      work.decisions[id]?.exception?.status !== "declined",
  );

/** Waiting ones first, the one sent last on top, then answered ones with the latest answer on top. */
export function byNeed(a: Ask, b: Ask): number {
  const waiting = Number(b.exception.status === "waiting") - Number(a.exception.status === "waiting");
  if (waiting !== 0) return waiting;
  if (a.exception.status === "waiting") return b.exception.askedAt.localeCompare(a.exception.askedAt);
  return (b.exception.decidedAt ?? "").localeCompare(a.exception.decidedAt ?? "");
}

/** Every ask on file. done is false while some orders are still being read. */
export function useAsks(): { asks: Ask[]; done: boolean } {
  const work = useDesk((s) => s.work);
  const ids = useMemo(() => {
    const here = Object.keys(work).filter((id) =>
      Object.values(work[id].decisions).some((decision) => decision.exception),
    );
    const seeded = RFQS.filter((rfq) => rfq.asks && !work[rfq.id]).map((rfq) => rfq.id);
    return [...here, ...seeded];
  }, [work]);
  const orders = useOpenOrders(ids);
  return useMemo(
    () => ({
      asks: orders.flatMap((open) => (open ? asksOn(open) : [])).sort(byNeed),
      done: orders.every((open) => open !== null),
    }),
    [orders],
  );
}

/**
 * What the same account asked for on other requests before this one: one entry for each request,
 * the latest first. How often it happens is part of the answer, and five lines at once are one time.
 */
export function askedBefore(asks: Ask[], ask: Ask): Ask[][] {
  const account = accountFor(ask)?.id;
  if (!account) return [];
  const requests = new Map<string, Ask[]>();
  for (const other of asks) {
    if (other.docId === ask.docId || accountFor(other)?.id !== account || other.exception.askedAt >= ask.exception.askedAt) continue;
    requests.set(other.docId, [...(requests.get(other.docId) ?? []), other]);
  }
  const askedAt = (request: Ask[]) => request.map(({ exception }) => exception.askedAt).sort().at(-1)!;
  return [...requests.values()].sort((a, b) => askedAt(b).localeCompare(askedAt(a)));
}

/** How often that was, and what came of it: "Once, approved", "3 times, 1 approved". */
export function askedLabel(requests: Ask[][]): string {
  const holds = (status: PriceException["status"]) => (request: Ask[]) => request.some(({ exception }) => exception.status === status);
  const approved = requests.filter(holds("approved")).length;
  if (requests.length > 1) return `${requests.length} times, ${approved || "none"} approved`;
  if (approved > 0) return requests[0].every(({ exception }) => exception.status === "approved") ? "Once, approved" : "Once, approved in part";
  return requests.some(holds("waiting")) ? "Once, still waiting" : "Once, declined";
}

/* ------------------------------------------------------------------ */
/* What an answer means                                                */
/* ------------------------------------------------------------------ */

export interface AtPrice {
  line: WorkingLine;
  /** Margin of the whole order with the line at that price. */
  orderMarginPct: number;
  /** Money on this line under the floor. */
  givenUp: number;
}

/** The line and its order with this line at another price. */
export function askAt({ open, line, seen }: Ask, price: number): AtPrice {
  const { result, order, ctx, work } = open;
  const n = result.lines.findIndex(({ id }) => id === line.id);
  const at = workingLine(result.lines[n], { ...work.decisions[line.id], price, exception: undefined }, contextsOf(result, work.decisions, ctx)(n + 1));
  const lines = order.lines.map((each) => (each.id === line.id ? at : each));
  return {
    line: at,
    orderMarginPct: orderTotals(lines, result, order.customer).marginPct,
    givenUp: underFloor(seen, price),
  };
}

export const underFloor = ({ floorPrice, qty }: Seen, at: number): number => Math.max(0, roundCents((floorPrice - at) * qty));

/** What a manager allowed: the price asked for, or another one. Null for a no, and while it waits. */
export const allowedPrice = ({ status, granted, price }: PriceException): number | null =>
  status === "approved" ? (granted ?? price) : null;

export interface Tally {
  asked: number;
  approved: number;
  declined: number;
  /** Money under the floor: what was allowed, or what would be if every open ask got a yes. */
  givenUp: number;
}

export function tally(asks: Ask[]): Tally {
  const counted: Tally = { asked: asks.length, approved: 0, declined: 0, givenUp: 0 };
  for (const { exception, seen } of asks) {
    if (exception.status === "approved") counted.approved += 1;
    if (exception.status === "declined") counted.declined += 1;
    if (exception.status !== "declined") counted.givenUp += underFloor(seen, allowedPrice(exception) ?? exception.price);
  }
  return counted;
}

/* ------------------------------------------------------------------ */
/* Answering                                                           */
/* ------------------------------------------------------------------ */

/**
 * Records a manager's answer. After a no, hold is the price to quote instead;
 * without it the order goes back to whoever asked. Returns how to take it back.
 */
export const answerAsk = ({ docId, lineId }: Ask, answer: Answer, hold?: number): (() => void) =>
  undoable([docId], () => {
    const desk = useDesk.getState();
    desk.answerException(docId, lineId, answer);
    if (hold !== undefined) desk.decide(docId, lineId, { price: hold });
  });

/** Puts an answered ask back in the queue, for a manager who thinks again. Only while the order is open. */
export const askAgain = ({ docId, lineId, open, exception }: Ask): (() => void) =>
  undoable([docId], () => {
    const { price, reason, was, askedBy, askedAt } = exception;
    useDesk.getState().resetLine(docId, lineId, {
      ...open.work.decisions[lineId],
      price,
      exception: { price, reason, was, askedBy, askedAt, status: "waiting" },
    });
  });

/** Gives up on an ask and sells at a price that needs nobody's permission. */
export const withdraw = ({ docId, lineId }: Ask, hold: number): (() => void) =>
  undoable([docId], () => useDesk.getState().decide(docId, lineId, { price: hold, exception: undefined }));

/* ------------------------------------------------------------------ */
/* Looking back                                                        */
/* ------------------------------------------------------------------ */

export const ANSWERED_DEFAULTS = { state: "waiting", answer: "", account: "", by: "" };
export type AnsweredFilters = typeof ANSWERED_DEFAULTS;

export type AnswerKind = "as-asked" | "another-price" | "declined";

export const answerKind = ({ status, granted, price }: PriceException): AnswerKind =>
  status === "declined" ? "declined" : granted !== undefined && granted !== price ? "another-price" : "as-asked";

/** The account the answer was for, also when the order has gone to another one since. */
export function accountFor({ open, exception: { status, terms } }: Ask): Customer | null {
  if (status === "waiting" || !terms) return open.order.customer;
  return terms.customerId === open.order.customer?.id ? open.order.customer : open.ctx.book.customer(terms.customerId);
}

/** Account id for filtering. Orders without an account share one. */
export const accountKey = (ask: Ask): string => accountFor(ask)?.id ?? "none";

/** Answered asks that pass the filters. leaveOut skips one of them, to count what its choices would show. */
export function filterAnswered(
  asks: Ask[],
  { answer, account, by }: AnsweredFilters,
  leaveOut?: keyof AnsweredFilters,
): Ask[] {
  return asks.filter(
    (ask) =>
      (!answer || leaveOut === "answer" || answerKind(ask.exception) === answer) &&
      (!account || leaveOut === "account" || accountKey(ask) === account) &&
      (!by || leaveOut === "by" || ask.exception.askedBy === by),
  );
}
