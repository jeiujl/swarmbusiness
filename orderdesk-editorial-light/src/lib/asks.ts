"use client";

import { useMemo } from "react";
import { RFQS } from "@/data/rfqs";
import { useOpenOrders } from "@/lib/reading";
import { useDesk, type OpenOrder } from "@/lib/store";
import type { PriceException, WorkingLine } from "@/lib/types";

/** Requests to sell under the floor, gathered from every order on the desk. */

export interface Ask {
  /** "RFQ-2050:L3" */
  id: string;
  docId: string;
  lineId: string;
  open: OpenOrder;
  line: WorkingLine;
  exception: PriceException;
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
    return [{ id: `${open.doc.id}:${line.id}`, docId: open.doc.id, lineId: line.id, open, line, exception }];
  });
}

/** Waiting ones first, longest wait on top, then answered ones with the latest answer on top. */
export function byNeed(a: Ask, b: Ask): number {
  const waiting = Number(b.exception.status === "waiting") - Number(a.exception.status === "waiting");
  if (waiting !== 0) return waiting;
  if (a.exception.status === "waiting") return a.exception.askedAt.localeCompare(b.exception.askedAt);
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

/** The other asks from the same account, newest first. How often it happens is part of the answer. */
export const earlierAsks = (asks: Ask[], ask: Ask): Ask[] =>
  asks.filter(
    (other) =>
      other.id !== ask.id &&
      other.open.order.customer !== null &&
      other.open.order.customer.id === ask.open.order.customer?.id &&
      other.exception.askedAt < ask.exception.askedAt,
  );
