import type { ReactNode } from "react";
import { Card } from "@/components/ui";
import type { RoiResult } from "@/lib/roi";
import { cn } from "@/lib/utils";
import {
  TRADE_WORDS,
  type Trade,
  answerSentence,
  breakEvenText,
  gain,
  paybackText,
  perDollar,
} from "./roi-words";

export const DISCLAIMER = "An estimate from your own numbers, not a promise.";

/** The one figure, as large as its length allows. */
export function NetFigure({ net, className }: { net: number; className?: string }) {
  const text = gain(net);
  return (
    <p
      data-testid="roi-net"
      className={cn("font-semibold", text.length > 8 ? "text-3xl" : "text-display", className)}
    >
      {text}
    </p>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="shrink-0 text-ink-2">{label}</dt>
      <dd className="text-right font-medium text-balance first-letter:uppercase">{children}</dd>
    </div>
  );
}

export function Answer({
  roi,
  trade,
  className,
}: {
  roi: RoiResult;
  trade: Trade;
  className?: string;
}) {
  const { pace, caveat } = TRADE_WORDS[trade.id];
  const breakEven = breakEvenText(roi, trade);
  return (
    <Card asChild>
      <section aria-label="The answer" className={cn("p-5", className)}>
        <p aria-live="polite" className="text-lg font-medium text-pretty">
          {answerSentence(roi, trade)}
        </p>
        <NetFigure net={roi.net} className="mt-6" />
        <p className="mt-1.5 text-sm text-ink-2">
          a month after the plan{pace && `, ${pace.note}`}
        </p>
        <dl className="mt-6 divide-y border-y text-sm">
          {roi.multiple !== null && (
            <Fact label="Back for every $1 of plan">
              <span data-testid="roi-multiple" className="tabular-nums">
                {perDollar(roi.multiple)}
              </span>
            </Fact>
          )}
          <Fact label="Plan paid back in">
            {roi.paybackDays === null ? "Never, at this rate" : paybackText(roi.paybackDays)}
          </Fact>
          {breakEven && <Fact label="Covers the plan">{breakEven}</Fact>}
        </dl>
        <p className="mt-4 text-xs text-pretty text-ink-3">
          {caveat && <>{caveat} </>}
          {DISCLAIMER}
        </p>
      </section>
    </Card>
  );
}
