"use client";

import { Button, KeyHint, LinkButton } from "@/components/ui";
import { askAbout, editLine } from "@/components/workbench/bench";
import { money, percent, percentWhole, plural, unitMoney } from "@/lib/format";
import { outgrown } from "@/lib/order";
import { useDesk, useMe } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import type { Issue } from "@/lib/types";
import { holdPrice, withdrawAsk } from "./actions";
import { IssueFrame } from "./issue-frame";
import { MarginFigure, UnitPrice } from "./line-figures";
import { whatIf, type LineView } from "./line-view";

/** Where the thin price came from, and what it runs into. */
function reasonFor({ line, decision, ctx }: LineView): string {
  const { price, unitPrice, sku } = line;
  const { exception } = decision;
  const asked = unitMoney(unitPrice);
  const limit =
    unitPrice < price!.cost
      ? `It costs us ${unitMoney(price!.cost)}.`
      : `Our floor is ${unitMoney(price!.floorPrice)}, ${percentWhole(price!.floorPct)} margin.`;
  if (exception?.status === "declined") {
    const why = exception.note ? `: ${exception.note}` : ".";
    return `${exception.decidedBy} declined ${unitMoney(exception.price)}${why}`;
  }
  const lapsed = outgrown(line, exception, ctx);
  // A cost that went up may have been said already.
  if (lapsed) return lapsed.endsWith(limit.replace("It costs us", "It now costs")) ? lapsed : `${lapsed} ${limit}`;
  if (decision.price != null) return `You priced it at ${asked}. ${limit}`;
  if (price!.basis === "requested") return `They asked for ${asked}. ${limit}`;
  const paid = ctx.customer?.lastPaid[sku!.id];
  return `They last paid ${asked}${paid ? `, ${plural(paid.daysAgo, "day")} ago` : ""}. ${limit}`;
}

/** A price under the floor: what it would cost to let it stand, and the price that clears it. */
export function PriceQuestion({ view, issue }: { view: LineView; issue: Issue }) {
  const me = useMe();
  const { line, n, decision } = view;
  const price = line.price!;
  const held = whatIf(view, { price: price.recommended, exception: undefined });
  const manager = me.role === "manager";

  return (
    <IssueFrame
      tone={issue.code === "below-cost" || decision.exception?.status === "declined" ? "stop" : "check"}
      tour={TOUR.marginAlert}
      title={reasonFor(view)}
      instead={
        <>
          <span className="font-medium [grid-area:item]">
            {price.recommended === price.floorPrice ? "At our floor" : "At today's price"}
          </span>
          <span className="truncate text-small font-medium text-good [grid-area:words]">
            Keeps {money(held.extended - line.extended)}
          </span>
          <span className="text-right font-medium [grid-area:price] @max-[37rem]/order:hidden">
            <UnitPrice price={held.unitPrice} />
          </span>
          <span className="text-right font-medium [grid-area:amount]">{money(held.extended)}</span>
          <span className="text-right text-small text-ink-2 [grid-area:margin]">
            <MarginFigure line={held} />
          </span>
        </>
      }
      actions={
        <>
          <Button size="sm" onClick={() => holdPrice(view)}>
            Hold at {unitMoney(price.recommended)}
            <KeyHint keys="a" />
          </Button>
          <Button
            size="sm"
            variant="quiet"
            aria-label={manager ? `Approve this price on line ${n}` : `Ask for approval on line ${n}`}
            onClick={() => askAbout(line.id)}
          >
            {manager ? "Approve this price" : "Ask for approval"}
          </Button>
          <Button size="sm" variant="quiet" onClick={() => editLine(line.id, "price")}>
            Another price
          </Button>
        </>
      }
    />
  );
}

/** A manager has been asked. Says who asked and why, and lets a manager answer here. */
export function WaitingQuestion({ view }: { view: LineView }) {
  const me = useMe();
  const answer = useDesk((s) => s.answerException);
  const { line, docId, n } = view;
  const { askedBy, reason } = view.decision.exception!;
  const asked = unitMoney(line.unitPrice);

  return (
    <IssueFrame
      tone="wait"
      title={`${askedBy === me.name ? "You" : askedBy} asked a manager to allow ${asked}, ${percent(line.marginPct)} margin.`}
      actions={
        me.role === "manager" ? (
          <>
            <Button size="sm" onClick={() => answer(docId, line.id, { approved: true })}>
              Approve {asked}
            </Button>
            <Button size="sm" variant="quiet" onClick={() => answer(docId, line.id, { approved: false })}>
              Decline
            </Button>
          </>
        ) : (
          <>
            <LinkButton size="sm" href="/approvals">
              See it in Approvals
            </LinkButton>
            <Button
              size="sm"
              variant="quiet"
              aria-label={`Withdraw the ask on line ${n}`}
              onClick={() => withdrawAsk(view)}
            >
              Withdraw
            </Button>
          </>
        )
      }
    >
      <p className="mt-0.5 text-body text-pretty text-ink-2">{reason}</p>
    </IssueFrame>
  );
}
