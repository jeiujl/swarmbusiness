import clsx from "clsx";
import { Check } from "lucide-react";
import { Fragment } from "react";

/**
 * Where someone is in a task with a fixed order. Finished steps can be gone
 * back to when onGo is given.
 */
export function Stepper({
  label,
  steps,
  current,
  onGo,
  className,
}: {
  /** What the steps add up to: "Morning run". */
  label: string;
  steps: string[];
  /** Index of the step on screen. steps.length when all are done. */
  current: number;
  onGo?: (step: number) => void;
  className?: string;
}) {
  return (
    <ol aria-label={label} className={clsx("flex items-center gap-3", className)}>
      {steps.map((step, i) => {
        const done = i < current;
        const here = i === current;
        const face = (
          <>
            <span
              aria-hidden="true"
              className={clsx(
                "flex size-5.5 shrink-0 items-center justify-center rounded-full border text-micro font-semibold",
                done && "border-ink bg-ink text-paper",
                here && "border-ink text-ink",
                !done && !here && "border-line-2 text-ink-3",
              )}
            >
              {done ? <Check className="size-3" strokeWidth={3} /> : i + 1}
            </span>
            <span className={clsx("truncate", !here && "max-sm:sr-only")}>{step}</span>
            {done ? <span className="sr-only">, done</span> : null}
          </>
        );
        const look = clsx(
          "inline-flex min-w-0 items-center gap-2 text-body whitespace-nowrap",
          here ? "font-medium text-ink" : done ? "text-ink-2" : "text-ink-3",
        );
        return (
          <Fragment key={step}>
            {i > 0 ? (
              <li
                aria-hidden="true"
                className={clsx("h-px min-w-3 flex-1", done || here ? "bg-ink-3" : "bg-line-2")}
              />
            ) : null}
            <li aria-current={here ? "step" : undefined} className="min-w-0">
              {done && onGo ? (
                <button
                  type="button"
                  onClick={() => onGo(i)}
                  className={clsx(look, "rounded-tag hover:text-ink touch:min-h-10")}
                >
                  {face}
                </button>
              ) : (
                <span className={look}>{face}</span>
              )}
            </li>
          </Fragment>
        );
      })}
    </ol>
  );
}
