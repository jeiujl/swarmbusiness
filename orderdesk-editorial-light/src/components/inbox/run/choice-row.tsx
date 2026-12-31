"use client";

import clsx from "clsx";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { ItemName } from "@/components/order/item-name";
import { ConfidenceBadge, Kbd } from "@/components/ui";
import { money, percent, unitMoney } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import type { WorkingLine } from "@/lib/types";
import type { Choice } from "./questions";

const band = (confidence: number) => (confidence >= 90 ? "high" : confidence >= 70 ? "check" : "low");

const FRAME = "w-full rounded-control border bg-paper px-3.5 py-3 text-left";

export const choiceFrame = (first: boolean, given: boolean) =>
  clsx(FRAME, given ? "border-carbon bg-carbon-wash" : first ? "border-ink" : "border-line-2");

/** What the line comes to with this choice, in the same three places every time. */
function Figures({ after, showStock }: { after: WorkingLine; showStock: boolean }) {
  const { stock, unitPrice, marginPct, price, sourced } = after;
  const under = price !== null && marginPct < price.floorPct - 1e-9;
  return (
    <span
      className={clsx(
        "grid shrink-0 gap-x-3 text-right text-small whitespace-nowrap text-ink-2 @max-[36rem]:col-start-2 @max-[36rem]:mt-1.5 @max-[36rem]:flex @max-[36rem]:gap-x-4 @max-[36rem]:touch:col-span-2 @max-[36rem]:touch:col-start-1",
        showStock ? "grid-cols-[6.5rem_5.5rem_3.5rem]" : "grid-cols-[5.5rem_3.5rem]",
      )}
    >
      {showStock ? (
        <span className={clsx("empty:hidden @min-[36rem]:empty:block", stock && stock.short > 0 && "text-check")}>
          {stock && !sourced ? stockLabel(stock) : null}
        </span>
      ) : null}
      <span className="text-body font-medium text-ink">{unitMoney(unitPrice)}</span>
      <span className={clsx(under && "text-check")}>
        {percent(marginPct)}
        <span className="sr-only @max-[36rem]:not-sr-only"> margin</span>
      </span>
    </span>
  );
}

/** One way to answer. The first is the one we would take, and Enter takes it. */
export function ChoiceRow({
  choice,
  keys,
  first,
  given,
  showStock,
  onTake,
}: {
  choice: Choice;
  /** The key that takes it. */
  keys: string;
  first: boolean;
  /** It is the answer that was given. */
  given: boolean;
  showStock: boolean;
  onTake: () => void;
}) {
  const { label, item, apart, why, confidence, after, keeps, total } = choice;
  return (
    <button
      type="button"
      onClick={onTake}
      aria-pressed={given || undefined}
      className={clsx(
        choiceFrame(first, given),
        "grid grid-cols-[2.75rem_minmax(0,1fr)_auto] items-start gap-x-2 transition-colors hover:border-ink hover:bg-desk",
      )}
    >
      <span aria-hidden="true" className="touch:hidden">
        {given ? <Check className="mt-0.5 size-4 text-carbon" /> : <Kbd keys={keys} />}
      </span>
      <span className="min-w-0 touch:col-span-2 touch:col-start-1">
        {item ? <ItemName item={item} wrap /> : <span className="block font-medium">{label}</span>}
        {apart && apart.length > 0 ? <span className="block text-small font-medium">{apart.join(", ")}</span> : null}
        {why ? <span className="block text-small text-pretty text-ink-2">{why}</span> : null}
        {confidence !== undefined || (keeps && keeps >= 0.01) ? (
          <span className="mt-1.5 flex items-center gap-2 text-small">
            {confidence !== undefined ? <ConfidenceBadge confidence={confidence} band={band(confidence)} /> : null}
            {keeps && keeps >= 0.01 ? <span className="font-medium text-good">Keeps {money(keeps)}</span> : null}
          </span>
        ) : null}
        {given ? <span className="sr-only">, your answer</span> : null}
      </span>
      {after ? <Figures after={after} showStock={showStock} /> : null}
      {total === undefined ? null : <span className="font-medium whitespace-nowrap">{money(total)}</span>}
    </button>
  );
}

/** A choice that takes a figure or a few words first. */
export function ChoiceForm({
  keys,
  given,
  label,
  children,
}: {
  keys: string;
  given: boolean;
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={clsx(choiceFrame(false, given), "grid grid-cols-[2.75rem_minmax(0,1fr)] items-start gap-x-2")}>
      <span aria-hidden="true" className="touch:hidden">
        {given ? <Check className="mt-0.5 size-4 text-carbon" /> : <Kbd keys={keys} />}
      </span>
      <div className="min-w-0 touch:col-span-2 touch:col-start-1">
        <p className="font-medium">{label}</p>
        <div className="mt-2">{children}</div>
      </div>
    </div>
  );
}
