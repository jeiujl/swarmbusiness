"use client";

import { Button, KeyHint } from "@/components/ui";
import { money, plural, quantity } from "@/lib/format";
import { GRADE_LABEL } from "@/lib/labels";
import { availabilityLabel } from "@/lib/order";
import { TOUR } from "@/lib/tour";
import type { SubstituteOffer, WorkingLine } from "@/lib/types";
import { shipLate, takeSubstitute } from "./actions";
import { IssueFrame } from "./issue-frame";
import { ItemName } from "./item-name";
import { MarginFigure, StockFigure, UnitPrice } from "./line-figures";
import { whatIf, type LineView, type Matter } from "./line-view";

/** The stand-in in the same columns as the line it would replace. */
function Substitute({ offer, line }: { offer: SubstituteOffer; line: WorkingLine }) {
  return (
    <>
      <div className="min-w-0 [grid-area:item]">
        <ItemName item={line.sku!} />
      </div>
      <span className="truncate text-small font-medium [grid-area:words]">{GRADE_LABEL[offer.grade]}</span>
      <span className="text-right [grid-area:qty]">{quantity(line.qty)}</span>
      <span className="text-small [grid-area:stock]">
        <StockFigure line={line} />
      </span>
      <span className="text-right [grid-area:price]">
        <UnitPrice price={line.unitPrice} />
      </span>
      <span className="text-right font-medium [grid-area:amount]">{money(line.extended)}</span>
      <span className="text-right text-small text-ink-2 [grid-area:margin]">
        <MarginFigure line={line} />
      </span>
    </>
  );
}

/** We cannot fill the item in time. Offers the stand-in under what it replaces, or the wait. */
export function StockQuestion({ view, issue }: { view: LineView; issue: Matter }) {
  const { line, read, n } = view;
  const offer = read.substitute?.skuId === line.sku!.id ? null : read.substitute;
  const instead = offer ? whatIf(view, { skuId: offer.skuId }) : null;
  const wait = plural(line.stock!.etaDays, "day");
  const refused = offer?.blocked ?? false;
  const recommended = instead !== null && !refused;

  return (
    <IssueFrame
      tone="check"
      tour={instead ? TOUR.substitute : undefined}
      title={issue.message}
      instead={instead ? <Substitute offer={offer!} line={instead} /> : undefined}
      actions={
        <>
          {recommended ? (
            <Button size="sm" onClick={() => takeSubstitute(view)}>
              Use the substitute
              <KeyHint keys="s" />
            </Button>
          ) : null}
          <Button
            size="sm"
            variant={recommended ? "quiet" : "secondary"}
            aria-label={`Ship late, ${wait}, on line ${n}`}
            onClick={() => shipLate(view)}
          >
            Ship late, {wait}
            {recommended ? null : <KeyHint keys="a" />}
          </Button>
          {instead && refused ? (
            <Button size="sm" variant="quiet" onClick={() => takeSubstitute(view)}>
              Use the substitute anyway
            </Button>
          ) : null}
        </>
      }
    >
      {instead ? (
        <p className="mt-0.5 max-w-[68ch] text-pretty text-ink-2">
          {offer!.note}
          {instead.stock!.short > 0 ? ` It is short as well: ${availabilityLabel(instead.stock!)}.` : null}
          {refused ? " They wrote no substitutions, so ask before you swap it." : null}
        </p>
      ) : null}
    </IssueFrame>
  );
}
