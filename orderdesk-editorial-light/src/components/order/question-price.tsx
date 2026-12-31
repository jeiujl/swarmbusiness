"use client";

import { Button, KeyHint, LinkButton } from "@/components/ui";
import { askAbout, editLine } from "@/components/workbench/bench";
import { money, percent, percentWhole, plural, unitMoney } from "@/lib/format";
import { declinedWords } from "@/lib/labels";
import { outgrown } from "@/lib/order";
import { useDesk, useMe } from "@/lib/store";
import { TOUR } from "@/lib/tour";
import type { WorkingLine } from "@/lib/types";
import { holdPrice, keepTheirPrice, takeOurPrice, withdrawAsk } from "./actions";
import { IssueFrame } from "./issue-frame";
import { MarginFigure, UnitPrice } from "./line-figures";
import { whatIf, type LineView, type Matter } from "./line-view";

/** Where the thin price came from, and what it runs into. */
function reasonFor({ line, decision, ctx }: LineView): string {
  const { price, unitPrice, sku } = line;
  const { exception } = decision;
  const asked = unitMoney(unitPrice);
  const limit =
    unitPrice < price!.cost
      ? `It costs us ${unitMoney(price!.cost)}.`
      : `Our floor is ${unitMoney(price!.floorPrice)}, ${percentWhole(price!.floorPct)} margin.`;
  if (exception?.status === "declined") return declinedWords(exception);
  const lapsed = outgrown(line, exception, ctx);
  // A cost that went up may have been said already.
  if (lapsed) return lapsed.endsWith(limit.replace("It costs us", "It now costs")) ? lapsed : `${lapsed} ${limit}`;
  if (decision.price != null) return `You priced it at ${asked}. ${limit}`;
  if (price!.basis === "requested") return `They asked for ${asked}. ${limit}`;
  const paid = ctx.customer?.lastPaid[sku!.id];
  return `They last paid ${asked}${paid ? `, ${plural(paid.daysAgo, "day")} ago` : ""}. ${limit}`;
}

/** The line at another price, in the same columns as the line itself. */
function AtPrice({ label, note, line }: { label: string; note?: string; line: WorkingLine }) {
  return (
    <>
      <span className="font-medium [grid-area:item]">{label}</span>
      {note ? <span className="truncate text-small font-medium text-good [grid-area:words]">{note}</span> : null}
      <span className="text-right font-medium [grid-area:price] @max-[37rem]/order:hidden">
        <UnitPrice price={line.unitPrice} />
      </span>
      <span className="text-right font-medium [grid-area:amount]">{money(line.extended)}</span>
      <span className="text-right text-small text-ink-2 [grid-area:margin]">
        <MarginFigure line={line} />
      </span>
    </>
  );
}

const AnotherPrice = ({ view }: { view: LineView }) => (
  <Button size="sm" variant="quiet" onClick={() => editLine(view.line.id, "price")}>
    Another price
  </Button>
);

/** A price they wrote that is far above ours: a slip, or an offer. Only a person can tell. */
function AboveQuestion({ view, issue }: { view: LineView; issue: Matter }) {
  const { own, offered } = view.line.price!;
  const { n } = view;
  return (
    <IssueFrame
      tone="check"
      title={issue.message}
      instead={<AtPrice label="At our price" line={whatIf(view, { price: own })} />}
      actions={
        <>
          <Button size="sm" data-confirm aria-label={`Use our price on line ${n}, ${unitMoney(own)}`} onClick={() => takeOurPrice(view)}>
            Use our price, {unitMoney(own)}
            <KeyHint keys="a" />
          </Button>
          <Button size="sm" variant="quiet" aria-label={`Keep ${unitMoney(offered)} on line ${n}`} onClick={() => keepTheirPrice(view)}>
            Keep {unitMoney(offered)}
          </Button>
          <AnotherPrice view={view} />
        </>
      }
    />
  );
}

/** What to charge, where the price that would go out is not one to let go without a word. */
export function PriceQuestion(props: { view: LineView; issue: Matter }) {
  return props.issue.code === "above-price" ? <AboveQuestion {...props} /> : <UnderQuestion {...props} />;
}

/** A price under the floor: what it would cost to let it stand, and the price that clears it. */
function UnderQuestion({ view, issue }: { view: LineView; issue: Matter }) {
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
        <AtPrice
          label={price.recommended === price.floorPrice ? "At our floor" : "At today's price"}
          note={`Keeps ${money(held.extended - line.extended)}`}
          line={held}
        />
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
          <AnotherPrice view={view} />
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
