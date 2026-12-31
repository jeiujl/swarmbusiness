"use client";

import clsx from "clsx";
import { useMemo, type ReactNode } from "react";
import { Button, KeyHint, LinkButton, Skeleton } from "@/components/ui";
import { PEOPLE } from "@/data/company";
import { money, percent } from "@/lib/format";
import { nextStepLabel } from "@/lib/labels";
import { isUnclear } from "@/lib/no-match";
import { acceptFixes, approveAll, canApprove, quotable, withoutItem, workingOrder } from "@/lib/order";
import { useSettling } from "@/lib/settling";
import { useMe, type OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import type { OrderTotals, WorkingOrder } from "@/lib/types";
import { nextStep } from "./actions";
import { GUTTER } from "./issue-frame";
import { atLines } from "./line-view";

const MANAGER = PEOPLE.find((person) => person.role === "manager")!;

/** "Subtotal $412.60, our truck $35.00, tax $34.04" */
const breakdown = ({ subtotal, freight, freightLabel, tax }: OrderTotals): string =>
  [
    `Subtotal ${money(subtotal)}`,
    freight > 0 ? `${freightLabel.toLowerCase()} ${money(freight)}` : freightLabel.toLowerCase(),
    tax > 0 ? `tax ${money(tax)}` : "no tax",
  ]
    .filter(Boolean)
    .join(", ");

function Totals({ totals }: { totals: OrderTotals }) {
  return (
    <div className="min-w-0 flex-[1_1_7rem]">
      <p className="flex flex-wrap items-baseline gap-x-2.5">
        <span className="text-title font-semibold proportional-nums">{money(totals.total)}</span>
        <span className="text-ink-2">
          {percent(totals.marginPct)} margin
          {totals.recovered > 0 ? (
            <span className="font-medium text-good">, {money(totals.recovered)} of it recovered</span>
          ) : null}
        </span>
      </p>
      <p className="text-small text-pretty text-ink-2 @max-[36rem]:hidden">{breakdown(totals)}</p>
    </div>
  );
}

/** What the order comes to once every recommended fix is taken: the thing the button agrees to. */
function useFixedTotals({ order, result, work, ctx, readiness }: OpenOrder): OrderTotals | null {
  return useMemo(() => {
    if (readiness.kind !== "fixes") return null;
    const { decisions } = work;
    const after = readiness.waiting.length > 0 ? acceptFixes(result, decisions, ctx) : approveAll(result, decisions, ctx);
    return workingOrder(result, after, ctx).totals;
  }, [order, readiness, result, work, ctx]);
}

/** In a narrow pane it takes no more room than the button above it. */
function Consequence({ children }: { children: ReactNode }) {
  return (
    <p className="mt-1 text-right text-small text-balance text-ink-2 @max-[36rem]:w-0 @max-[36rem]:min-w-full">
      {children}
    </p>
  );
}

/** What the quote says about the lines that have no item. Null when they all have one. */
function saidOf(order: WorkingOrder): string | null {
  const without = withoutItem(order);
  if (without.length === 0) return null;
  const them = without.length === 1 ? "it" : "them";
  if (!without.some(isUnclear)) return `The quote says we do not stock ${them}`;
  return without.every(isUnclear) ? `The quote asks about ${them}` : "The quote says where they stand";
}

function NextStep({ open }: { open: OpenOrder }) {
  const me = useMe();
  const { order, readiness } = open;
  const fixed = useFixedTotals(open);
  const waiting = readiness.kind === "waiting";
  const asked = waiting ? readiness.lineIds : readiness.kind === "fixes" ? readiness.waiting : [];
  const at = asked.map((id) => order.lines.findIndex((line) => line.id === id) + 1);
  const withManager = `${me.role === "manager" ? "You have" : `${MANAGER.name} has`} the ${at.length === 1 ? "price" : "prices"} on ${atLines(at)}`;
  const mine = waiting && me.role === "manager";
  const theirs = waiting && !mine;
  const idle = readiness.kind === "empty" || theirs;
  const said = saidOf(order);

  return (
    <>
      <div className="ml-auto shrink-0">
        <div className="flex justify-end gap-2">
          {theirs ? <LinkButton href="/approvals">Open Approvals</LinkButton> : null}
          <Button
            variant="primary"
            data-tour={TOUR.approve}
            disabled={idle}
            onClick={() => nextStep(open)}
          >
            {mine ? `Answer line ${at[0]}` : nextStepLabel(readiness, order)}
            {idle ? null : (
              <span className="contents @max-[32rem]:hidden">
                <KeyHint keys="mod+enter" onInk />
              </span>
            )}
          </Button>
        </div>
        {fixed && fixed.total !== order.totals.total ? (
          <Consequence>
            Makes it {money(fixed.total)} at {percent(fixed.marginPct)} margin
          </Consequence>
        ) : theirs ? (
          <Consequence>{withManager}</Consequence>
        ) : canApprove(readiness) && said ? (
          <Consequence>{said}</Consequence>
        ) : null}
      </div>
      {readiness.kind === "fixes" && asked.length > 0 ? (
        <p className="-mt-2 w-full text-right text-small text-pretty text-ink-2">{withManager}</p>
      ) : null}
    </>
  );
}

/** What the order comes to and the button that moves it on. Always in view. open is null while it is being read. */
export function ApproveBar({ open }: { open: OpenOrder | null }) {
  const settling = useSettling(open?.doc.id);
  return (
    <section
      aria-label="Total and approval"
      {...settling}
      className="@container border-t border-line bg-paper"
    >
      <div className={clsx("flex min-h-21 flex-wrap items-center justify-between gap-x-6 gap-y-2 py-3", GUTTER)}>
        {open ? (
          <>
            {quotable(open.order.lines).length > 0 ? <Totals totals={open.order.totals} /> : <span />}
            <NextStep open={open} />
          </>
        ) : (
          <>
            <Skeleton className="h-6 w-32" />
            <Button variant="primary" disabled>
              Reading
            </Button>
          </>
        )}
      </div>
    </section>
  );
}
