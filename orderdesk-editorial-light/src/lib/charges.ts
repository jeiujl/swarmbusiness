import { BRANCH_BY_ID, FREIGHT, QUOTE_VALID_DAYS } from "@/data/company";
import { roundCents } from "@/lib/pricing";
import type { Customer, OrderTotals, Quote } from "@/lib/types";

/** What goes on top of the goods, when it is paid, and how long a quote stands. The browser and the server both ask here. */

/** What somebody without an account pays by, and where they buy. */
export const WITHOUT_ACCOUNT = { terms: "Due on receipt", branch: "RFD" } as const satisfies Pick<Customer, "terms" | "branch">;

type Charges = Pick<OrderTotals, "freight" | "freightLabel" | "tax">;

function freightFor(subtotal: number, { delivery, rush }: Pick<Quote, "delivery" | "rush">): Omit<Charges, "tax"> {
  if (delivery === "will-call") return { freight: 0, freightLabel: "Will call" };
  if (rush) return { freight: FREIGHT.rush, freightLabel: "Rush courier" };
  if (subtotal >= FREIGHT.freeOver) return { freight: 0, freightLabel: "Our truck, no charge" };
  return { freight: FREIGHT.truck, freightLabel: "Our truck" };
}

/** Freight goes by how the order leaves, sales tax by the account and its branch. */
export function chargesOn(
  subtotal: number,
  way: Pick<Quote, "delivery" | "rush">,
  customer: Pick<Customer, "branch" | "taxExempt"> | null,
): Charges {
  const { freight, freightLabel } = freightFor(subtotal, way);
  const { salesTax, taxesDelivery } = BRANCH_BY_ID[(customer ?? WITHOUT_ACCOUNT).branch];
  const taxed = roundCents(subtotal + (taxesDelivery ? freight : 0));
  return { freight, freightLabel, tax: customer?.taxExempt ? 0 : roundCents(taxed * salesTax) };
}

/** The last moment a quote stands that was approved now. */
export function goodThrough(approvedAt: Date): Date {
  const until = new Date(approvedAt);
  until.setDate(until.getDate() + QUOTE_VALID_DAYS);
  return until;
}
