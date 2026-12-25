import type { BranchId, Sku, StockCheck } from "@/lib/types";

/** Trucks run between branches every night, so a transfer is one day out. */
export const TRANSFER_DAYS = 1;

export interface StockInput {
  sku: Sku;
  qty: number;
  branch: BranchId;
  /** Days from today until the contractor needs it, or null when not stated. */
  needByDays: number | null;
}

export function networkStock(sku: Sku): number {
  return Object.values(sku.stock).reduce((sum, n) => sum + n, 0);
}

export function checkStock({ sku, qty, branch, needByDays }: StockInput): StockCheck {
  const onHand = sku.stock[branch];
  const network = networkStock(sku);
  const short = Math.max(0, qty - network);

  const status =
    onHand >= qty ? "in-stock" : network >= qty ? "transfer" : network > 0 ? "partial" : "backorder";
  const etaDays = status === "in-stock" ? 0 : status === "transfer" ? TRANSFER_DAYS : sku.leadDays;

  return {
    status,
    branch,
    onHand,
    network,
    short,
    etaDays,
    meetsNeedBy: needByDays == null ? null : etaDays <= needByDays,
  };
}

/** True when the item, as it stands, will not do the job the contractor described. */
export function needsStandIn(stock: StockCheck): boolean {
  return stock.short > 0 || stock.meetsNeedBy === false;
}
