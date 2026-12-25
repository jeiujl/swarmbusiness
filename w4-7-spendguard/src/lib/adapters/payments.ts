import type { Cents, Iso } from "@/lib/types";

/** An approved purchase, ready to be paid. */
export interface PaymentOrder {
  requestId: string;
  vendorId: string;
  usdCents: Cents;
  approvedAt: Iso;
}

export interface PaymentReceipt {
  reference: string;
  simulated: boolean;
}

/** Pays for what was approved. The only provider in this repository is simulated: nothing here can move money. */
export interface PaymentProvider {
  readonly name: string;
  readonly simulated: boolean;
  release(order: PaymentOrder, signal?: AbortSignal): Promise<PaymentReceipt>;
}

/** "SIM-1201" for "REQ-1201". The same request always gets the same reference. */
export function simulatedReference(requestId: string): string {
  return `SIM-${requestId.replace(/^REQ-/, "")}`;
}

export const simulatedPayments: PaymentProvider = {
  name: "Simulated payments",
  simulated: true,
  async release(order, signal) {
    signal?.throwIfAborted();
    return { reference: simulatedReference(order.requestId), simulated: true };
  },
};
