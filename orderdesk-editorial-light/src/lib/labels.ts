import { TIER_LABEL } from "@/data/categories";
import type {
  Channel,
  Customer,
  PriceException,
  Readiness,
  StockCheck,
  SubstituteGrade,
  WorkingOrder,
} from "@/lib/types";
import { WITHOUT_ACCOUNT } from "@/lib/charges";
import { plural, quantity, unitMoney } from "@/lib/format";
import { withoutItem } from "@/lib/order";

/** One name per thing, so every screen, report and message uses the same words. */

/** "Contract pricing, Net 30". Without an account it is what the counter asks, in the same words on every screen. */
export function pricingLabel(customer: Pick<Customer, "tier" | "terms"> | null): string {
  const { tier, terms } = customer ?? { tier: "counter" as const, terms: WITHOUT_ACCOUNT.terms };
  return `${TIER_LABEL[tier]} pricing, ${terms.replace(/^Due/, "due")}`;
}

/** Where an order stands, for lists: "Ready", "3 fixes", "2 lines to check", "1 to source". */
export function readinessLabel(readiness: Readiness): string {
  switch (readiness.kind) {
    case "ready":
      return "Ready";
    case "partial": {
      const { toAsk, lineIds } = readiness;
      if (toAsk === 0) return `${lineIds.length} to source`;
      return toAsk === lineIds.length ? `${toAsk} to ask about` : `${lineIds.length} lines open`;
    }
    case "fixes":
      return plural(readiness.count, "fix", "fixes");
    case "look":
      return `${plural(readiness.lineIds.length, "line")} to check`;
    case "waiting":
      return "Waiting on a manager";
    case "empty":
      return "Nothing to quote";
  }
}

/** What the quote goes out without: " without line 3", " without 2 lines". Null when every line has an item. */
function without(order: WorkingOrder): string | null {
  const [first, ...more] = withoutItem(order);
  if (!first) return null;
  return ` without ${more.length > 0 ? `${more.length + 1} lines` : `line ${order.lines.indexOf(first) + 1}`}`;
}

/** The one button that moves an order forward. */
export function nextStepLabel(readiness: Readiness, order: WorkingOrder): string {
  switch (readiness.kind) {
    case "ready":
    case "partial":
      return `Approve${without(order) ?? " order"}`;
    case "fixes":
      return `Accept ${plural(readiness.count, "fix", "fixes")}${readiness.waiting.length > 0 ? "" : ` and approve${without(order) ?? ""}`}`;
    case "look": {
      const at = order.lines.findIndex((l) => l.id === readiness.lineIds[0]);
      return `Check line ${at + 1}`;
    }
    case "waiting":
      return "Waiting on a manager";
    case "empty":
      return "Nothing to quote";
  }
}

/** Short enough for a table cell. The full sentence is in the line's issues. */
export function stockLabel(stock: StockCheck): string {
  switch (stock.status) {
    case "in-stock":
      return `${quantity(stock.onHand)} here`;
    case "transfer":
      return `${quantity(stock.network)} by transfer`;
    case "partial":
      return `${quantity(stock.short)} short`;
    case "backorder":
      return "Out";
  }
}

export const GRADE_LABEL: Record<SubstituteGrade, string> = {
  direct: "Direct replacement",
  equivalent: "Does the same job",
  upgrade: "Meets or beats it",
};

export const CHANNEL_LABEL: Record<Channel, string> = {
  email: "Email",
  pdf: "PDF",
  text: "Text",
};

/** A manager's no with the note that came with it, as a sentence for whoever asked. */
export function declinedWords({ decidedBy, price, note }: PriceException): string {
  const words = `${decidedBy} declined ${unitMoney(price)}${note ? `: ${note}` : ""}`;
  return /[.!?]$/.test(words) ? words : `${words}.`;
}

/** The usual reasons to sell under the floor, for picking instead of typing. */
export const ASK_REASONS = [
  "Matching another supplier's quote",
  "Large job, more to follow",
  "Keeping the account",
  "Old stock we want to move",
];
