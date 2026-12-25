import { toUsdCents } from "@/lib/money";
import { localParts, type LocalParts } from "@/lib/time";
import type { Agent, Cents, Company, EvaluationContext, HistoryEntry, PurchaseRequest, Vendor } from "@/lib/types";
import { isPurchased, type RelevantHistory } from "./history";
import { imitatedVendor } from "./imitation";

/** How many earlier prices the price check looks at. */
const PRICE_SAMPLES = 6;

/** What the checks need to know about one request, gathered once. Nothing here depends on the policy. */
export interface Facts {
  request: PurchaseRequest;
  usdCents: Cents;
  company: Company;
  agent: Agent;
  agents: Record<string, Agent>;
  vendor: Vendor;
  vendors: Record<string, Vendor>;
  /** When the request was submitted, on the company's clock. */
  submitted: LocalParts;
  /** The approved vendor whose name this one imitates, if any. */
  imitated: Vendor | null;
  history: RelevantHistory;
  /** Purchases from this vendor by anyone, oldest first. */
  vendorPurchases: HistoryEntry[];
  /** The last few purchases of this item on the same billing cycle, from any vendor, oldest first. */
  earlierPrices: HistoryEntry[];
  /** The highest review limit in force since the request arrived, or 0 when it is being scored for the first time. */
  limitFacedCents: Cents;
}

export function gatherFacts(
  request: PurchaseRequest,
  around: Pick<EvaluationContext, "company" | "agents" | "vendors">,
  history: RelevantHistory,
  limitFacedCents: Cents = 0,
): Facts {
  // Guessing here could approve something, so an unknown agent or vendor is an error, not a default.
  const agent = around.agents[request.agentId];
  if (!agent) throw new Error(`Cannot evaluate ${request.id}: there is no agent "${request.agentId}"`);
  const vendor = around.vendors[request.vendorId];
  if (!vendor) throw new Error(`Cannot evaluate ${request.id}: there is no vendor "${request.vendorId}"`);

  return {
    request,
    usdCents: toUsdCents(request.amountCents, request.currency, around.company),
    company: around.company,
    agent,
    agents: around.agents,
    vendor,
    vendors: around.vendors,
    submitted: localParts(request.submittedAt, around.company.timeZone),
    imitated: imitatedVendor(vendor, around.vendors),
    history,
    vendorPurchases: history.sameVendor.filter(isPurchased),
    earlierPrices: history.sameItem
      .filter((entry) => isPurchased(entry) && entry.request.billingCycle === request.billingCycle)
      .slice(-PRICE_SAMPLES),
    limitFacedCents,
  };
}
