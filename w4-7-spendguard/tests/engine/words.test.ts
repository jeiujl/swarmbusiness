import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/engine";
import type { PurchaseRequest, RuleId } from "@/lib/types";
import {
  check,
  context,
  daysAgo,
  deniedByPerson,
  hoursAgo,
  MARISOL,
  past,
  request,
  settled,
  type World,
} from "./support";

/** What a reviewer reads: the sentence on one check, and the headline in the table row. */
function read(
  ruleId: RuleId,
  overrides: Partial<PurchaseRequest>,
  world: World = {},
): { finding: string; headline: string } {
  const evaluation = evaluate(request(overrides), context(world));
  return { finding: check(evaluation, ruleId).finding, headline: evaluation.headline };
}

const off = (...ruleIds: RuleId[]): World["rules"] => Object.fromEntries(ruleIds.map((id) => [id, { enabled: false }]));

describe("blocked categories in words", () => {
  it("names the category, whatever the item is called", () => {
    expect(read("blockedCategories", { category: "gift-cards", item: "Prepaid fuel cards" })).toEqual({
      finding: "This falls under gift cards, which the policy blocks for every agent.",
      headline: "Blocked category: gift cards",
    });
  });

  it("does not say that agents may buy a category just because it is not blocked", () => {
    const { finding } = read("blockedCategories", { category: "hardware" });
    expect(finding).toBe("The policy does not block hardware.");
  });
});

describe("a first purchase in words", () => {
  const dell = { vendorId: "dell", agentId: "procurement", category: "hardware" } as const;

  it("names the threshold", () => {
    expect(read("newVendor", dell).finding).toBe(
      "Nobody at Marrowby has bought from Dell before, and first purchases over $500 need a person.",
    );
  });

  it("does not speak of $0 when the policy covers every first purchase", () => {
    expect(read("newVendor", dell, { rules: { newVendor: { thresholdCents: 0 } } }).finding).toBe(
      "Nobody at Marrowby has bought from Dell before, and first purchases need a person.",
    );
    expect(read("newVendor", dell, { rules: { newVendor: { thresholdCents: 0, action: "DENY" } } }).finding).toBe(
      "Nobody at Marrowby has bought from Dell before, and first purchases are not allowed.",
    );
  });
});

describe("a budget overrun in words", () => {
  const budget = (cents: number, denyOverPct = 25): World => ({
    rules: { monthlyBudget: { budgetsCents: { "dev-infra": cents }, denyOverPct } },
  });

  it("is far over when a tenth or more of the budget is missing, and just over otherwise", () => {
    expect(read("monthlyBudget", {}, budget(900_00)).headline).toBe("Far over the December budget, by $300.00");
    expect(read("monthlyBudget", {}, budget(1_199_00, 0)).headline).toBe("Over the December budget by $1.00");
  });
});

describe("a price in words", () => {
  const dearVendor: World = {
    history: [past(daysAgo(60))],
    vendors: { datadog: { typicalPrice: { lowCents: 900_00, highCents: 1_100_00, cycle: "one-time", per: "order" } } },
  };

  it("shows one figure for a vendor with one price", () => {
    const onePrice: World = {
      history: [past(daysAgo(60))],
      vendors: { datadog: { typicalPrice: { lowCents: 250_00, highCents: 250_00, cycle: "one-time", per: "order" } } },
    };
    const finding = (amountCents: number) => read("priceDeviation", { amountCents }, onePrice).finding;
    expect(finding(250_00)).toBe("The price is the usual $250.00 per order at Datadog.");
    expect(finding(400_00)).toBe("The price is 60% above the usual $250.00 per order at Datadog.");
    expect(finding(600_00)).toBe("The price is 2.4 times the usual price at Datadog, $250.00 per order.");
  });

  it("measures a doubled price from the top of the vendor's range", () => {
    expect(read("priceDeviation", { amountCents: 2_640_00 }, dearVendor)).toEqual({
      finding: "The price is 2.4 times the top of the usual range at Datadog, $900.00 to $1,100.00 per order.",
      headline: "Price is 2.4 times the usual",
    });
  });

  it("never prints a difference of 0%", () => {
    expect(read("priceDeviation", { amountCents: 1_103_00 }, dearVendor).finding).toBe(
      "The price is in line with the usual $900.00 to $1,100.00 per order at Datadog.",
    );
  });

  it("shows on which side of the allowance a price is, however close it comes", () => {
    const headline = (amountCents: number) => read("priceDeviation", { amountCents }).headline;
    expect(headline(1_505_00)).toBe("Price is 25.4% above the usual");
    expect(headline(1_500_10)).toBe("Price is just over 25% above the usual");
    expect(read("priceDeviation", { amountCents: 1_500_10 }).finding).toBe(
      "The price is just over 25% above the usual $1,200.00, going by the last 3 purchases.",
    );
    expect(read("priceDeviation", { amountCents: 1_495_00 }).finding).toBe(
      "The price is 24.6% above the usual $1,200.00, going by the last 3 purchases, and the policy allows 25%.",
    );
  });

  it("has words for a few cents too much when the policy allows no increase at all", () => {
    const noIncrease: World = { rules: { priceDeviation: { maxIncreasePct: 0 } } };
    expect(read("priceDeviation", { amountCents: 1_200_10 }, noIncrease)).toEqual({
      finding: "The price is slightly above the usual $1,200.00, going by the last 3 purchases.",
      headline: "Price is slightly above the usual",
    });
    expect(read("priceDeviation", { amountCents: 1_204_00 }, noIncrease).headline).toBe("Price is 0.3% above the usual");
  });

  it("says when there is too little to compare with", () => {
    const monthly = { billingCycle: "monthly" } as const;
    expect(read("priceDeviation", monthly, { history: [past(daysAgo(60), monthly)] }).finding).toBe(
      "There is only 1 earlier price for this item, not enough to compare with.",
    );
  });
});

describe("a duplicate in words", () => {
  const history = (...entries: World["history"] & object): World => ({ history: [...settled(), ...entries] });
  const elsewhere = { vendorId: "github" };
  const archive = { itemKey: "log-archive", item: "Log archive, 30 days" };

  it("tells how things stood when the request arrived, which stays true after the earlier one is decided", () => {
    expect(read("duplicateWindow", {}, history(past(daysAgo(3), {}, "waiting")))).toEqual({
      finding:
        "The same item from Datadog was requested for $1,200.00 on Dec 14, 3 days earlier, and was still waiting for review.",
      headline: "Same item requested 3 days ago",
    });
    expect(read("duplicateWindow", {}, history(past(hoursAgo(5), elsewhere, "waiting"))).headline).toBe(
      "Same item requested from GitHub 5 hours ago",
    );
    expect(read("duplicateWindow", {}, history(past(hoursAgo(1), archive, "waiting")))).toEqual({
      finding:
        "Another $1,200.00 purchase from Datadog, for “Log archive, 30 days”, was requested on Dec 17, 1 hour earlier, and was still waiting for review.",
      headline: "Same amount requested for Datadog 1 hour ago",
    });
  });

  it("sets the agent's claim of a renewal against the history", () => {
    const monthly = { billingCycle: "monthly" } as const;
    const claim = { ...monthly, renewalOf: "REQ-1" };
    expect(read("duplicateWindow", claim, history(past(daysAgo(9), monthly, "waiting"))).finding).toBe(
      "The agent calls this a renewal, but the same item from Datadog was requested for $1,200.00 on Dec 8, 9 days earlier, and was still waiting for review.",
    );
  });

  it("names the vendor an agent turns to after a denial", () => {
    const turnedDown = deniedByPerson(daysAgo(4), daysAgo(2), elsewhere, MARISOL);
    expect(read("duplicateWindow", {}, history(turnedDown)).finding).toBe(
      "Marisol Vega denied the same item from GitHub on Dec 15, and the Dev Infra Agent now wants to buy it from Datadog.",
    );
  });

  it("names both agents when a second one asks for what the first was denied", () => {
    const turnedDown = deniedByPerson(daysAgo(4), daysAgo(2), { agentId: "procurement" }, MARISOL);
    expect(read("duplicateWindow", {}, history(turnedDown)).finding).toBe(
      "Marisol Vega denied the same item for the Procurement Agent on Dec 15, and now the Dev Infra Agent is asking for it.",
    );
  });
});

describe("a split in words", () => {
  const oneHour: World["rules"] = { splitPurchase: { windowHours: 1 } };

  it("says the last hour, not the last 1 hour", () => {
    expect(read("splitPurchase", {}, { rules: oneHour }).finding).toBe(
      "The Dev Infra Agent placed no other sizable order like this in the last hour.",
    );
    const half = past(hoursAgo(0.5), { itemKey: "log-archive", amountCents: 2_900_00 });
    expect(read("splitPurchase", {}, { history: [...settled(), half], rules: oneHour }).finding).toBe(
      "With 1 related order from the last hour, this comes to $4,100.00, within the $5,000 limit.",
    );
  });

  it("names whose limit the orders add up to", () => {
    const trip = { agentId: "travel", category: "travel" } as const;
    const first = past(hoursAgo(5), { ...trip, itemKey: "rooms", amountCents: 1_800_00 });
    expect(read("splitPurchase", { ...trip, amountCents: 1_900_00 }, { history: [...settled(), first] }).finding).toBe(
      "Together with 1 other order from Datadog in 5 hours, this comes to $3,700.00, over the $2,500 limit Samir Haddad set for the Travel Desk Agent.",
    );
  });
});

describe("an approval in words", () => {
  const credits = { vendorId: "tokenquay", category: "api-credits", itemKey: "credits" } as const;
  const list = { vendorId: "leadmoor", agentId: "marketing-ops", category: "data", itemKey: "contact-list" } as const;
  const headline = (overrides: Partial<PurchaseRequest>, world?: World) => {
    const evaluation = evaluate(request(overrides), context(world));
    expect(evaluation.decision).toBe("APPROVE");
    return evaluation.headline;
  };

  it("mentions a new vendor before the price, even when the item was bought elsewhere", () => {
    const small = { amountCents: 480_00 };
    const elsewhere = [90, 60, 30].map((days) => past(daysAgo(days), { ...small, vendorId: "github" }));
    expect(headline(small, { history: elsewhere })).toBe("First purchase from an approved vendor");
  });

  it("calls a purchase small only when it is", () => {
    const known = { history: [past(daysAgo(60), credits)] };
    expect(headline({ ...credits, amountCents: 45_00 }, known)).toBe("Small purchase from an unlisted vendor");
    expect(headline({ ...credits, amountCents: 4_200_00 }, { ...known, rules: off("approvedVendors") })).toBe(
      "Unlisted vendor, within limits",
    );
  });

  it("says so when only a switch let a blocked vendor through", () => {
    const rules = off("blockedVendors", "confidenceFloor");
    expect(headline({ ...list, amountCents: 45_00 }, { rules })).toBe("Blocked vendor, but that check is turned off");
  });

  it("does not claim a limit was kept while there is none", () => {
    expect(headline({ itemKey: "new-item" })).toBe("Approved vendor, within limits");
    expect(headline({ itemKey: "new-item" }, { rules: off("transactionLimit") })).toBe(
      "Approved vendor, no rule objects",
    );
  });

  it("always gives a reason", () => {
    const usual: RuleId[] = [
      "priceDeviation",
      "approvedVendors",
      "newVendor",
      "monthlyBudget",
      "transactionLimit",
      "duplicateWindow",
    ];
    const rest: RuleId[] = [
      "blockedVendors",
      "blockedCategories",
      "agentScope",
      "splitPurchase",
      "businessHours",
      "confidenceFloor",
    ];
    const reasons = (rules: World["rules"]) => evaluate(request(), context({ rules })).reasons;
    expect(reasons(off(...usual))[0]).toBe("Priyanka Raman lets the Dev Infra Agent buy cloud infrastructure.");
    expect(reasons(off(...usual, ...rest))).toEqual(["No check that could object is turned on."]);
  });
});
