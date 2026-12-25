import { cn } from "@/lib/cn";
import { hasMissed } from "@/lib/prospects";
import type { RankedProspect } from "@/lib/types";

/**
 * How the score adds up. The bar has one compartment per line below it, in the same order, each as wide
 * as the line is worth and filled as far as the shop scored.
 */
export function ScoreLedger({ prospect }: { prospect: RankedProspect }) {
  const { reasons } = prospect;
  return (
    <>
      <div aria-hidden="true" className="mb-2.5 flex h-2.5 gap-[3px]">
        {reasons.map(({ label, points, max }) => (
          <span
            key={label}
            className="basis-0 overflow-hidden rounded-xs bg-steel-100 inset-ring inset-ring-steel-200"
            style={{ flexGrow: max }}
          >
            <span
              className="block h-full bg-[#2B5278]"
              style={{ width: `${(points / max) * 100}%` }}
            />
          </span>
        ))}
      </div>
      <ul className="flex flex-col gap-1">
        {reasons.map(({ label, points, max }) => (
          <li
            key={label}
            className={cn("flex justify-between gap-4", points === 0 && "text-muted")}
          >
            <span className="min-w-0 wrap-break-word">{label}</span>
            <span className="whitespace-nowrap tabular-nums">
              <span className={cn(points > 0 && "font-semibold")}>{points}</span>{" "}
              <span className="text-sm text-muted">of {max}</span>
            </span>
          </li>
        ))}
      </ul>
      {!hasMissed(prospect) && prospect.testCalls.length > 0 && (
        <p className="mt-2.5 text-muted">
          They pick up after hours, so they go below every shop that missed a call.
        </p>
      )}
    </>
  );
}

/** The lines above, added up. */
export function ScoreTotal({ prospect: { score, reasons } }: { prospect: RankedProspect }) {
  const outOf = reasons.reduce((sum, { max }) => sum + max, 0);
  return (
    <p className="whitespace-nowrap tabular-nums">
      <span className="font-display text-2xl leading-none font-bold">{score}</span>{" "}
      <span className="text-sm text-muted">of {outOf}</span>
    </p>
  );
}
