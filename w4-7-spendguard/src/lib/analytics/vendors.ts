import type { Cents, Iso, WorkspaceData } from "@/lib/types";
import { memoized } from "./memo";
import { filterRows, isCommitted } from "./rows";
import { statement } from "./statement";

/** What Marrowby has bought from one vendor since the ledger began. */
export interface VendorSummary {
  vendorId: string;
  requestCount: number;
  /** Requests that ended in a purchase. */
  purchaseCount: number;
  committedCents: Cents;
  waitingCents: Cents;
  deniedCents: Cents;
  firstPurchaseAt: Iso | null;
  lastPurchaseAt: Iso | null;
  /** The newest request, bought or not. */
  lastRequestAt: Iso | null;
  /** Agents that have asked to buy here, in the fixed agent order. */
  agentIds: readonly string[];
}

export const vendorSummary = memoized((data: WorkspaceData, vendorId: string): VendorSummary => {
  const rows = filterRows(data, { vendorId });
  const purchases = rows.filter((row) => isCommitted(row.outcome));
  const totals = statement(data, { vendorId });
  const asked = new Set(rows.map((row) => row.request.agentId));
  return {
    vendorId,
    requestCount: rows.length,
    purchaseCount: purchases.length,
    committedCents: totals.committed.usdCents,
    waitingCents: totals.waiting.usdCents,
    deniedCents: totals.denied.usdCents,
    firstPurchaseAt: purchases.at(0)?.request.submittedAt ?? null,
    lastPurchaseAt: purchases.at(-1)?.request.submittedAt ?? null,
    lastRequestAt: rows.at(-1)?.request.submittedAt ?? null,
    agentIds: Object.keys(data.agents).filter((agentId) => asked.has(agentId)),
  };
});

/** Every vendor's totals, in the order vendors were added. */
export const vendorSummaries = memoized((data: WorkspaceData): readonly VendorSummary[] =>
  Object.keys(data.vendors).map((vendorId) => vendorSummary(data, vendorId)),
);
