import type { ReactNode } from "react";
import type { Score, ScoreLine } from "@/lib/engine/types";
import { Icon } from "./icons";
import { Ruler } from "./ruler";

/** "18/20" to look at, "18 out of 20" to listen to. */
export function Points({ earned, max, className = "" }: { earned: number; max: number; className?: string }) {
  return (
    <span className={`figures ${className}`}>
      <span aria-hidden>
        {earned}
        <span className="text-graphite">/{max}</span>
      </span>
      <span className="sr-only">
        {earned} out of {max}
      </span>
    </span>
  );
}

/**
 * The one big number on a page, with its ruler.
 *
 *   <ScoreHeadline label="Bio score" value={89} valueLabel="Best rewrite"
 *     before={37} beforeLabel="Your bio now" headline="before" />
 */
export function ScoreHeadline({
  label,
  value,
  valueLabel,
  before,
  beforeLabel,
  headline = "value",
  max = 100,
  children,
}: {
  /** What is being scored: "Bio score". */
  label: string;
  /** The blue mark. */
  value: number;
  valueLabel?: string;
  /** The grey mark. */
  before?: number;
  beforeLabel?: string;
  /** Which of the two is the big number. */
  headline?: "value" | "before";
  max?: number;
  /** A sentence under the ruler, such as where the score comes from. */
  children?: ReactNode;
}) {
  const shown = headline === "before" && before !== undefined ? before : value;
  return (
    <div className="grid gap-x-8 gap-y-6 sm:grid-cols-[auto_1fr]">
      <p className="figures text-5xl">
        <span className="sr-only">{label}: </span>
        {shown}
        <span className="text-xl text-graphite">
          <span aria-hidden>/{max}</span>
          <span className="sr-only"> out of {max}</span>
        </span>
      </p>
      <div className="min-w-0 sm:pt-2.5">
        <Ruler value={value} before={before} max={max} size="lg" />
        {(valueLabel || beforeLabel) && (
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-sm">
            {before !== undefined && beforeLabel && <Key mark="bg-graphite" name={beforeLabel} value={before} />}
            {valueLabel && <Key mark="bg-ink" name={valueLabel} value={value} />}
          </dl>
        )}
        {children && <p className="mt-2 text-sm text-graphite">{children}</p>}
      </div>
    </div>
  );
}

function Key({ mark, name, value }: { mark: string; name: string; value: number }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className={`h-3.5 w-[3px] ${mark}`} />
      <dt className="text-graphite">{name}</dt>
      <dd className="figures">{value}</dd>
    </div>
  );
}

/**
 * Where the points went: a ruler for every line of the score, which opens to
 * show each check, its points and the reason. Give it `before` to compare.
 */
export function ScoreBreakdown({ score, before }: { score: Score; before?: Score }) {
  return (
    <div className="border-t border-rule">
      {score.lines.map((line) => (
        <Line key={line.id} line={line} before={before?.lines.find((other) => other.id === line.id)?.earned} />
      ))}
    </div>
  );
}

function Line({ line, before }: { line: ScoreLine; before?: number }) {
  return (
    <details className="group/line border-b border-rule">
      <summary className="grid min-h-14 grid-cols-[1fr_auto_1.25rem] items-center gap-x-4 gap-y-3 rounded-sm py-3.5 sm:grid-cols-[8.5rem_1fr_3.5rem_1.25rem] sm:gap-x-6">
        <span className="font-medium">{line.label}</span>
        <span className="order-last col-span-full pb-1 sm:order-none sm:col-span-1 sm:pb-0">
          <Ruler value={line.earned} before={before} max={line.max} />
        </span>
        <span className="text-right text-sm">
          <Points earned={line.earned} max={line.max} />
          {before !== undefined && before !== line.earned && <span className="sr-only">, was {before}</span>}
        </span>
        <Icon name="chevron" className="size-5 text-graphite transition-transform group-open/line:rotate-180" />
      </summary>
      {/* The right edge is the one the points above have, clear of the arrow. */}
      <ul className="mt-1 mb-5 space-y-4 border-l-2 border-ink pr-9 pl-5 sm:pr-11">
        {line.checks.map((check) => (
          <li key={check.id}>
            <p className="flex items-baseline justify-between gap-4 text-sm">
              <span className="font-medium">{check.label}</span>
              <Points earned={check.earned} max={check.max} />
            </p>
            <p className="note mt-0.5 max-w-[38rem]">{check.note}</p>
          </li>
        ))}
      </ul>
    </details>
  );
}
