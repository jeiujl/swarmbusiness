import { Check, Copy, Minus } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui";
import { money } from "@/lib/format";
import type { PricingPlan } from "@/lib/types";
import { cn } from "@/lib/utils";
import { limitOf, setupText, sheetRows } from "./plans";

export interface PlanProps {
  plans: PricingPlan[];
  /** "One average job pays for" */
  coverLabel: string;
  /** "Two and a half months" */
  coverText: (plan: PricingPlan) => string;
  onCopy: (plan: PricingPlan) => void;
}

export function Price({ plan, className }: { plan: PricingPlan; className?: string }) {
  return (
    <span className="whitespace-nowrap">
      <span className={cn("font-semibold tabular-nums", className ?? "text-3xl")}>
        {money(plan.monthly)}
      </span>{" "}
      <span className="text-ink-2">a month</span>
    </span>
  );
}

function CopyOffer({
  plan,
  onCopy,
  className,
}: { plan: PricingPlan; className?: string } & Pick<PlanProps, "onCopy">) {
  return (
    <Button
      variant={plan.recommended ? "primary" : "secondary"}
      icon={Copy}
      hotkey={plan.recommended ? "c" : undefined}
      onClick={() => onCopy(plan)}
      className={className}
    >
      Copy offer<span className="sr-only"> for {plan.name}</span>
    </Button>
  );
}

/** Three options on one sheet, the way this trade writes its own estimates. */
export function PlanSheet({ plans, coverLabel, coverText, onCopy }: PlanProps) {
  /* The recommended column is one tall card. Cells draw its edges, so the table stays a table. */
  const cell = (plan: PricingPlan) =>
    cn("px-4 text-left align-top font-normal", plan.recommended && "border-x bg-card");
  const row = (label: ReactNode, value: (plan: PricingPlan, i: number) => ReactNode) => (
    <tr key={String(label)}>
      <th scope="row" className="border-t py-2.5 pr-6 text-left align-top font-normal text-ink-2">
        {label}
      </th>
      {plans.map((plan, i) => (
        <td key={plan.id} className={cn("border-t py-2.5", cell(plan))}>
          {value(plan, i)}
        </td>
      ))}
    </tr>
  );
  const limit = limitOf(plans[0]);

  return (
    <table className="w-full table-fixed border-separate border-spacing-0 text-sm">
      <caption className="sr-only">What each plan costs and does</caption>
      <colgroup>
        <col className="w-[31%]" />
      </colgroup>
      <thead>
        <tr aria-hidden>
          <td />
          {plans.map((plan) => (
            <td
              key={plan.id}
              className={cn(
                plan.recommended && "rounded-t-lg border-x border-t bg-card px-4 pt-3 text-xs text-ink-2",
              )}
            >
              {plan.recommended && "Recommended"}
            </td>
          ))}
        </tr>
        <tr>
          <td />
          {plans.map((plan) => (
            <th
              key={plan.id}
              scope="col"
              data-testid={`plan-${plan.id}`}
              className={cn("pt-1 pb-4", cell(plan))}
            >
              <span className="block text-lg font-semibold">{plan.name}</span>
              {plan.recommended && <span className="sr-only">, recommended, </span>}
              <span className="mt-2 block">
                <Price plan={plan} />
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {row(coverLabel, (plan) => (
          <span className="font-medium">{coverText(plan)}</span>
        ))}
        {row("Best for", (plan) => plan.bestFor)}
        {row("Setup", (plan) => setupText(plan))}
        {sheetRows(plans).map(({ does, from }) =>
          row(does, (_, i) =>
            i >= from ? (
              <>
                <Check aria-hidden className="mt-0.5 size-4" strokeWidth={2} />
                <span className="sr-only">Yes</span>
              </>
            ) : (
              <>
                <Minus aria-hidden className="mt-0.5 size-4 text-ink-4" strokeWidth={1.75} />
                <span className="sr-only">No</span>
              </>
            ),
          ),
        )}
        {limit &&
          row(`${limit.of.charAt(0).toUpperCase()}${limit.of.slice(1)}`, (plan) => (
            <span className="tabular-nums">Up to {limitOf(plan)?.most}</span>
          ))}
        <tr>
          <td className="border-t" />
          {plans.map((plan) => (
            <td
              key={plan.id}
              className={cn(
                "border-t py-4",
                cell(plan),
                plan.recommended && "rounded-b-lg border-b",
              )}
            >
              <CopyOffer plan={plan} onCopy={onCopy} />
            </td>
          ))}
        </tr>
      </tbody>
    </table>
  );
}

/** The same three, one under the other, for a phone. */
export function PlanList({ plans, coverLabel, coverText, onCopy }: PlanProps) {
  return (
    <div className="flex flex-col gap-2">
      {plans.map((plan) => (
        <section
          key={plan.id}
          aria-labelledby={`plan-name-${plan.id}`}
          data-testid={`plan-${plan.id}`}
          className={cn(
            "@container px-4 py-5",
            plan.recommended ? "rounded-lg border bg-card" : "border-x border-transparent",
          )}
        >
          <div className="grid gap-x-8 gap-y-4 @lg:grid-cols-2">
            <div>
              {plan.recommended && <p className="text-xs text-ink-2">Recommended</p>}
              <h2 id={`plan-name-${plan.id}`} className="text-lg font-semibold">
                {plan.name}
              </h2>
              <p className="mt-1">
                <Price plan={plan} />
              </p>
              <p className="mt-1 text-ink-2">{setupText(plan)}</p>
              <p className="mt-3 text-pretty">{plan.bestFor}</p>
              <p className="mt-3 text-ink-2">
                {coverLabel}{" "}
                <span className="font-medium text-ink first-letter:lowercase">
                  {coverText(plan)}
                </span>
              </p>
            </div>
            <ul className="flex flex-col gap-2">
              {plan.features.map((feature) => (
                <li key={feature} className="flex gap-2.5">
                  <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-2" strokeWidth={2} />
                  {feature}
                </li>
              ))}
            </ul>
          </div>
          <CopyOffer plan={plan} onCopy={onCopy} className="mt-5 w-full @lg:w-auto" />
        </section>
      ))}
    </div>
  );
}
