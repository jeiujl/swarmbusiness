import { cn } from "@/lib/cn";
import { count, money, plural } from "@/lib/format";
import type { Metrics } from "@/lib/metrics";

/** The figures of the calls on screen, each with the words that finish its sentence. */
export function totalWords(totals: Metrics): [figure: string, words: string][] {
  const { totalCalls, missed, conversations, booked, revenue } = totals;
  return [
    [count(totalCalls), totalCalls === 1 ? "call" : "calls"],
    [count(missed), "missed"],
    [count(conversations), conversations === 1 ? "recovered conversation" : "recovered conversations"],
    [count(booked), "booked"],
    [money(revenue), "recovered revenue"],
  ];
}

export function totalSentence(totals: Metrics): string {
  return totalWords(totals)
    .map(([figure, words]) => `${figure} ${words}`)
    .join(", ");
}

export function dayWords(totals: Metrics): string {
  const { totalCalls, missed, booked, revenue } = totals;
  return [
    plural(totalCalls, "call"),
    missed > 0 && `${count(missed)} missed`,
    booked > 0 && `${count(booked)} booked`,
    revenue > 0 && money(revenue),
  ]
    .filter(Boolean)
    .join(", ");
}

/** What the calls on screen add up to. Every figure is `summarize()` over exactly those calls. */
export function Totals({ totals, className }: { totals: Metrics; className?: string }) {
  return (
    <p className={cn("flex flex-wrap items-baseline gap-x-6 gap-y-1", className)}>
      {totalWords(totals).map(([figure, words], index) => (
        <span key={index} className="whitespace-nowrap text-muted">
          <b className="mr-1.5 font-display text-2xl leading-none font-bold text-ink tabular-nums">
            {figure}
          </b>
          {words}
        </span>
      ))}
    </p>
  );
}
