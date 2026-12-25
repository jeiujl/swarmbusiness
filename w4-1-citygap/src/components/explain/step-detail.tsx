import { cn, TextButton } from "@/components/ui";
import * as format from "@/lib/format";
import type { ExplainInput, ExplainStep } from "@/lib/types";
import { SourceTable } from "./source-table";
import { WorkedSum } from "./worked-sum";

/** One step in full: the formula, every input with its source, and the sums to type into a calculator. */
export function StepDetail({
  step,
  steps = [],
  onGoTo,
}: {
  step: ExplainStep;
  /** The steps around it, so that an input can lead to the step it comes from. */
  steps?: ExplainStep[];
  onGoTo?: (stepId: string) => void;
}) {
  return (
    <div className="pt-1 pb-4">
      <p className="text-body text-ink-2">{step.formula}</p>
      {step.inputs.length > 0 ? (
        <dl className="mt-3 grid grid-cols-[minmax(0,1fr)_auto_auto] gap-x-3 text-caption">
          {step.inputs.map((input) => (
            <div
              key={input.label}
              className={cn(
                "col-span-3 grid grid-cols-subgrid items-baseline border-b border-rule-soft py-1",
                input.step && onGoTo && "pointer-coarse:py-3.5",
              )}
            >
              <dt>
                {input.label}
                {input.note ? <span className="block text-ink-3">{input.note}</span> : null}
              </dt>
              <dd className="figure text-right">{format.explained(input)}</dd>
              <dd className="w-17 text-ink-3">
                <Source input={input} steps={steps} onGoTo={onGoTo} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {step.table ? <SourceTable {...step.table} /> : null}
      {step.lines && step.lines.length > 0 ? (
        <dl className="mt-3 border-l-2 border-ink pl-3">
          {step.lines.map((line) => (
            <WorkedSum key={line.label} {...line} />
          ))}
        </dl>
      ) : null}
    </div>
  );
}

function Source({
  input,
  steps,
  onGoTo,
}: {
  input: ExplainInput;
  steps: ExplainStep[];
  onGoTo?: (stepId: string) => void;
}) {
  if (input.source === "dataset") return "Data";
  if (input.source === "assumption") return "Assumption";
  const index = steps.findIndex((step) => step.id === input.step);
  if (index < 0 || !onGoTo) return "Worked out";
  return (
    <TextButton onClick={() => onGoTo(steps[index].id)}>Step {index + 1}</TextButton>
  );
}
