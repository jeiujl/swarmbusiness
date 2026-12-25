"use client";

import clsx from "clsx";
import { useMemo, type ReactNode } from "react";
import { Button, LinkButton, Skeleton } from "@/components/ui";
import { PEOPLE } from "@/data/company";
import { money, percent } from "@/lib/format";
import { nextStepLabel } from "@/lib/labels";
import { approveAll, workingOrder } from "@/lib/order";
import { useMe, type OpenOrder } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import type { OrderTotals } from "@/lib/types";
import { nextStep } from "./actions";
import { GUTTER, KeyHint } from "./issue-frame";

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
    <div className="min-w-0">
      <p className="flex flex-wrap items-baseline gap-x-2.5">
        <span className="text-title font-semibold proportional-nums">{money(totals.total)}</span>
        <span className="text-ink-2">
          {percent(totals.marginPct)} margin
          {totals.recovered > 0 ? (
            <span className="font-medium text-good">, {money(totals.recovered)} of it recovered</span>
          ) : null}
        </span>
      </p>
      <p className="text-small text-pretty text-ink-2 max-sm:hidden">{breakdown(totals)}</p>
    </div>
  );
}

/** What the order comes to once every recommended fix is taken: the thing the button agrees to. */
function useFixedTotals({ result, work, ctx, readiness }: OpenOrder): OrderTotals | null {
  return useMemo(
    () =>
      readiness.kind === "fixes"
        ? workingOrder(result, approveAll(result, work.decisions, ctx), ctx).totals
        : null,
    [readiness, result, work.decisions, ctx],
  );
}

function Consequence({ children }: { children: ReactNode }) {
  return <p className="mt-1 text-right text-small text-pretty text-ink-2 max-sm:text-left">{children}</p>;
}

function NextStep({ open }: { open: OpenOrder }) {
  const me = useMe();
  const { order, readiness } = open;
  const fixed = useFixedTotals(open);
  const waiting = readiness.kind === "waiting";
  const position = waiting ? order.lines.findIndex((l) => l.id === readiness.lineIds[0]) + 1 : 0;
  const mine = waiting && me.role === "manager";
  const theirs = waiting && !mine;
  const idle = readiness.kind === "empty" || theirs;

  return (
    <div className="shrink-0">
      <div className="flex justify-end gap-2">
        {theirs ? <LinkButton href="/approvals">Open Approvals</LinkButton> : null}
        <Button
          variant="primary"
          data-tour={TOUR.approve}
          disabled={idle}
          onClick={() => nextStep(open)}
        >
          {mine ? `Answer line ${position}` : nextStepLabel(readiness, order)}
          {idle ? null : <KeyHint keys="mod+enter" onInk />}
        </Button>
      </div>
      {fixed && fixed.total !== order.totals.total ? (
        <Consequence>
          Makes it {money(fixed.total)} at {percent(fixed.marginPct)} margin
        </Consequence>
      ) : theirs ? (
        <Consequence>
          {MANAGER.name} has the price on line {position}
        </Consequence>
      ) : null}
    </div>
  );
}

/** What the order comes to and the button that moves it on. Always in view. open is null while it is being read. */
export function ApproveBar({ open }: { open: OpenOrder | null }) {
  return (
    <section
      aria-label="Total and approval"
      className={clsx(
        "flex min-h-[5.25rem] items-center justify-between gap-x-6 gap-y-2 border-t border-line bg-paper py-3",
        GUTTER,
      )}
    >
      {open ? (
        <>
          {open.order.lines.length > 0 ? <Totals totals={open.order.totals} /> : <span />}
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
    </section>
  );
}
