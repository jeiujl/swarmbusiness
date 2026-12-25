import { cn } from "@/components/ui";
import * as format from "@/lib/format";
import { PLOT } from "./plot";

export interface ScorePart {
  id: string;
  label: string;
  points: number;
  /** The most this part can add. */
  outOf: number;
}

/** What a score out of 100 is made of. Each track is as long as the points it can add. */
export function ScoreParts({
  parts,
  tone,
  className,
}: {
  parts: ScorePart[];
  /** Vermilion for opportunity, ink for anything else. */
  tone: "signal" | "ink";
  className?: string;
}) {
  const longest = Math.max(...parts.map((part) => part.outOf), 1);
  return (
    <dl className={cn("grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-1.5", className)}>
      {parts.map(({ id, label, points, outOf }) => (
        <div key={id} className="col-span-3 grid grid-cols-subgrid items-center">
          <dt className="text-body text-ink-2">{label}</dt>
          <dd className="contents">
            <span
              aria-hidden="true"
              className={cn("h-2 bg-sunk", PLOT)}
              style={{ width: `${(outOf / longest) * 100}%` }}
            >
              <span
                className={cn("block h-full", tone === "signal" ? "bg-signal" : "bg-ink")}
                style={{ width: `${outOf > 0 ? Math.min(1, points / outOf) * 100 : 0}%` }}
              />
            </span>
            <span className="text-right text-caption text-ink-3">
              <span className="figure text-body text-ink">{format.quantity(points, "score")}</span> of{" "}
              <span className="figure">{format.score(outOf)}</span>
            </span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
