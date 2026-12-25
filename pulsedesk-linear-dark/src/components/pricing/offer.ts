import { firstName, money } from "@/lib/format";
import type { PricingPlan, Prospect } from "@/lib/types";
import { everythingIn, setupText } from "./plans";

/** The offer in writing, for the text or email that goes out while they are still on the phone. */
export function offerText({
  plan,
  plans,
  coverage,
  terms,
  prospect,
}: {
  plan: PricingPlan;
  plans: PricingPlan[];
  /** What one average win pays for, as a sentence. */
  coverage: string;
  terms: string;
  prospect: Prospect;
}): string {
  const to = firstName(prospect.contact.trim());
  const business = prospect.business.trim();
  const from = [prospect.callerName.trim(), prospect.callerCompany.trim()].filter(Boolean);
  return [
    `${to ? `Hi ${to}, here's` : "Here's"} the plan ${business ? `for ${business}` : "we talked about"}.`,
    `${plan.name}: ${money(plan.monthly)} a month. ${setupText(plan)}.`,
    everythingIn(plan, plans)
      .map((line) => `- ${line}`)
      .join("\n"),
    `${coverage} That's an estimate, so check it against your own numbers.`,
    terms,
    from.join("\n"),
  ]
    .filter(Boolean)
    .join("\n\n");
}
