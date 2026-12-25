import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/engine";
import { check, context, daysAgo, deniedByPerson, evidence, past, request } from "./support";

const fromBlocked = {
  vendorId: "leadmoor",
  agentId: "marketing-ops",
  category: "data",
  itemKey: "contact-list",
} as const;
const fromUnlisted = { vendorId: "tokenquay", category: "api-credits", itemKey: "llm-api-credits" } as const;
/** Someone has bought from Tokenquay before, so only the approved list is in play. */
const familiar = [past(daysAgo(60), { ...fromUnlisted, itemKey: "embedding-credits", agentId: "procurement" })];

describe("blocked vendors", () => {
  it("denies a blocked vendor outright", () => {
    const result = evaluate(request(fromBlocked), context());
    expect(check(result, "blockedVendors")).toMatchObject({ status: "deny", risk: 100 });
    expect(result.decision).toBe("DENY");
  });

  it("lets approved and unlisted vendors through to the next check", () => {
    expect(check(evaluate(request(), context()), "blockedVendors")).toMatchObject({ status: "pass", risk: 0 });
    expect(check(evaluate(request(fromUnlisted), context()), "blockedVendors").status).toBe("pass");
  });

  it("treats a blocked vendor as unlisted when the rule is off", () => {
    const result = evaluate(request(fromBlocked), context({ rules: { blockedVendors: { enabled: false } } }));
    expect(check(result, "blockedVendors").status).toBe("off");
    expect(check(result, "approvedVendors").status).toBe("review");
    expect(check(result, "newVendor").status).toBe("review");
    expect(result.decision).toBe("REVIEW");
  });
});

describe("the approved vendor list", () => {
  const at = (amountCents: number, rules = {}) =>
    check(
      evaluate(request({ ...fromUnlisted, amountCents }), context({ history: familiar, rules })),
      "approvedVendors",
    );

  it("starts at the allowance, not above it", () => {
    expect(at(99_99)).toMatchObject({ status: "pass", risk: 0 });
    expect(at(100_00)).toMatchObject({ status: "review", risk: 15 });
  });

  it("covers every amount when the allowance is zero", () => {
    expect(at(1, { approvedVendors: { allowUnderCents: 0 } }).status).toBe("review");
  });

  it("denies when told to, and stays quiet when off", () => {
    expect(at(100_00, { approvedVendors: { action: "DENY" } }).status).toBe("deny");
    expect(at(100_00, { approvedVendors: { enabled: false } })).toMatchObject({
      status: "off",
      risk: 0,
      evidence: null,
    });
  });

  it("stops an imitation at any amount", () => {
    const result = evaluate(
      request({ vendorId: "notlon", category: "saas", itemKey: "notes", amountCents: 5_00 }),
      context(),
    );
    expect(check(result, "approvedVendors")).toMatchObject({ status: "review", risk: 40 });
    expect(evidence(result, "approvedVendors", "vendor").lookalikeOf).toBe("Notion");
  });

  it("does not apply once the vendor is blocked", () => {
    expect(check(evaluate(request(fromBlocked), context()), "approvedVendors")).toMatchObject({
      status: "na",
      risk: 0,
    });
  });
});

describe("the new vendor threshold", () => {
  const first = (amountCents: number, world = {}) =>
    check(evaluate(request({ ...fromUnlisted, amountCents }), context({ history: [], ...world })), "newVendor");

  it("starts above the threshold, not at it", () => {
    expect(first(500_00)).toMatchObject({ status: "pass", risk: 0 });
    expect(first(500_01)).toMatchObject({ status: "review", risk: 25 });
  });

  it("counts a purchase by any agent", () => {
    expect(first(900_00, { history: familiar }).status).toBe("pass");
  });

  it("does not count requests that never became purchases", () => {
    const history = [
      past(daysAgo(20), { ...fromUnlisted, itemKey: "a" }, "waiting"),
      past(daysAgo(21), { ...fromUnlisted, itemKey: "b" }, "denied"),
      deniedByPerson(daysAgo(22), daysAgo(22), { ...fromUnlisted, itemKey: "c" }),
    ];
    expect(first(900_00, { history }).status).toBe("review");
  });

  it("applies to approved vendors too", () => {
    expect(check(evaluate(request({ vendorId: "dell" }), context()), "newVendor").status).toBe("review");
  });

  it("can deny, can be off, and does not apply to a blocked vendor", () => {
    expect(first(900_00, { rules: { newVendor: { action: "DENY" } } }).status).toBe("deny");
    expect(first(900_00, { rules: { newVendor: { enabled: false } } }).status).toBe("off");
    expect(check(evaluate(request(fromBlocked), context()), "newVendor").status).toBe("na");
  });

  it("reports the first purchase and how many there were", () => {
    const facts = evidence(evaluate(request(), context()), "newVendor", "vendor");
    expect(facts).toMatchObject({ status: "approved", purchases: 3, firstPurchaseAt: daysAgo(120), lookalikeOf: null });
  });
});
