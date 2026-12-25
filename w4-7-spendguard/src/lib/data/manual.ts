import type { PurchaseRequest } from "@/lib/types";

/** A purchase typed in by hand. The workspace supplies the id and the time. */
export type ManualPurchase = Omit<PurchaseRequest, "id" | "submittedAt" | "source" | "linkedRequestIds" | "renewalOf"> &
  Partial<Pick<PurchaseRequest, "linkedRequestIds" | "renewalOf">>;
