"use client";

import { ChevronRight } from "lucide-react";
import { useId, useState } from "react";
import type { ExplainStep } from "@/lib/types";
import { shown, StepDetail } from "./step-detail";

/**
 * The arithmetic behind a result as numbered steps. Each shows its answer, and opens to the
 * formula, every input with its source, and the sums to type into a calculator.
 */
export function ExplainSteps({
  steps,
  defaultOpen = [],
}: {
  steps: ExplainStep[];
  /** Ids of the steps to show open. */
  defaultOpen?: string[];
}) {
  const id = useId();
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(defaultOpen));
  const allOpen = steps.every((step) => open.has(step.id));

  function setStep(stepId: string, isOpen: boolean) {
    setOpen((current) => {
      if (current.has(stepId) === isOpen) return current;
      const next = new Set(current);
      if (isOpen) next.add(stepId);
      else next.delete(stepId);
      return next;
    });
  }

  function goTo(stepId: string) {
    setStep(stepId, true);
    const summary = document.getElementById(`${id}-${stepId}`)?.querySelector("summary");
    summary?.scrollIntoView({ block: "nearest", behavior: "smooth" });
    summary?.focus({ preventScroll: true });
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => setOpen(new Set(allOpen ? [] : steps.map((step) => step.id)))}
        className="mb-2 rounded-xs py-1 text-caption font-medium underline decoration-rule-strong underline-offset-3 hover:decoration-ink"
      >
        {allOpen ? "Close every step" : "Open every step"}
      </button>
      <ol className="border-t">
        {steps.map((step, i) => (
          <li key={step.id} className="border-b">
            <details
              id={`${id}-${step.id}`}
              open={open.has(step.id)}
              onToggle={(event) => setStep(step.id, event.currentTarget.open)}
              className="group"
            >
              <summary className="flex min-h-9 scroll-mt-16 list-none items-center gap-2 py-1.5 text-body transition-colors duration-100 hover:bg-hover pointer-coarse:min-h-11 [&::-webkit-details-marker]:hidden">
                <ChevronRight
                  size={14}
                  aria-hidden="true"
                  className="shrink-0 text-ink-3 transition-transform duration-150 group-open:rotate-90"
                />
                <span className="figure w-4 shrink-0 text-right text-ink-3">{i + 1}</span>
                <span className="min-w-0 flex-1 font-medium">{step.title}</span>
                <span className="figure">{shown(step.result)}</span>
              </summary>
              <StepDetail step={step} steps={steps} onGoTo={goTo} />
            </details>
          </li>
        ))}
      </ol>
    </div>
  );
}
