import { describe, expect, it } from "vitest";
import { type PaymentOrder, simulatedPayments, simulatedReference } from "@/lib/adapters";
import { NOW } from "../engine/support";

const order: PaymentOrder = { requestId: "REQ-1201", vendorId: "github", usdCents: 40_00, approvedAt: NOW };

describe("simulated payments", () => {
  it("gives a request a reference that is plainly simulated", () => {
    expect(simulatedReference("REQ-1201")).toBe("SIM-1201");
    expect(simulatedReference("from-the-api")).toBe("SIM-from-the-api");
  });

  it("releases an order without moving money, and says so", async () => {
    expect(simulatedPayments.simulated).toBe(true);
    await expect(simulatedPayments.release(order)).resolves.toEqual({ reference: "SIM-1201", simulated: true });
  });

  it("releases nothing once it has been called off", async () => {
    await expect(
      simulatedPayments.release(order, AbortSignal.abort(new Error("The page was closed."))),
    ).rejects.toThrow("The page was closed.");
  });
});
