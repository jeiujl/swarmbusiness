import { money } from "@/lib/format";
import type { PricingPlan } from "@/lib/types";

/*
 * Every plan does what the smaller one does, and more. The data says it the way a person
 * would: "Everything in Answer", then what is new, then "Up to 400 leads a month".
 * These read that back, so the sheet can put each thing on one line across all three.
 */

const INHERITS = "Everything in ";
const LIMIT = /^Up to ([\d,]+) (.+)$/;

const added = (plan: PricingPlan) =>
  plan.features.filter((feature) => !feature.startsWith(INHERITS) && !LIMIT.test(feature));

/** How many a month, and of what: { most: "400", of: "leads a month" }. */
export function limitOf(plan: PricingPlan): { most: string; of: string } | null {
  const match = plan.features.map((feature) => LIMIT.exec(feature)).find(Boolean);
  return match ? { most: match[1], of: match[2] } : null;
}

/** One line per thing PulseDesk does, with the smallest plan that does it. */
export function sheetRows(plans: PricingPlan[]): { does: string; from: number }[] {
  return plans.flatMap((plan, from) => added(plan).map((does) => ({ does, from })));
}

/** The whole list for one plan, for somebody who will only ever see that plan. */
export function everythingIn(plan: PricingPlan, plans: PricingPlan[]): string[] {
  const limit = limitOf(plan);
  return [
    ...plans.slice(0, plans.indexOf(plan) + 1).flatMap(added),
    ...(limit ? [`Up to ${limit.most} ${limit.of}`] : []),
  ];
}

export function recommendedIn(plans: PricingPlan[]): PricingPlan {
  return plans.find((plan) => plan.recommended) ?? plans[0];
}

/** The plan on the table: the one picked on the ROI page, or else the one we recommend. */
export function offeredIn(plans: PricingPlan[], planMonthly: number): PricingPlan {
  return plans.find((plan) => plan.monthly === planMonthly) ?? recommendedIn(plans);
}

export function setupText({ setup }: PricingPlan): string {
  return setup > 0 ? `${money(setup)} once to set it up` : "Nothing to set it up";
}
