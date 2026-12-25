import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { contextFor, ENGINE_NAME, evaluate } from "@/lib/engine";
import { RULE_ORDER } from "@/lib/policy/rules";
import { fromLocal } from "@/lib/time";
import { play, stories } from "../workspace/story";
import { freeze } from "../workspace/support";
import { cases } from "./cases";
import { check, context, daysAgo, evidence, ledger, NOW, past, request, settled } from "./support";

const credits = {
  category: "api-credits",
  item: "LLM API credits, annual prepay",
  itemKey: "llm-api-credits",
  amountCents: 4_800_00,
  billingCycle: "annual",
} as const;

describe("the hero: the same credits from a reseller nobody has used", () => {
  const bought = past(fromLocal("2026-12-14 10:12"), { ...credits, agentId: "procurement", vendorId: "openai" });
  const proposal = request({
    ...credits,
    agentId: "procurement",
    vendorId: "tokenquay",
    justification: "Lower quoted rate for the same model credits through the end of next year.",
  });
  const result = evaluate(proposal, context({ history: [...settled(), bought] }));

  it("goes to review at exactly 62%", () => {
    expect(result.decision).toBe("REVIEW");
    expect(result.confidence).toBe(62);
    expect(result.risk).toBe(75);
    expect(result.triggered).toEqual(["approvedVendors", "newVendor", "duplicateWindow"]);
  });

  it("accounts for every point it lost", () => {
    expect(ledger(result)).toEqual({ "unlisted-vendor": -12, "first-purchase": -16, "bought-elsewhere": -10 });
  });

  it("leads with the purchase it duplicates", () => {
    expect(result.headline).toBe("Same item bought from OpenAI 3 days ago");
    expect(result.reasons[0]).toBe("OpenAI sold Marrowby the same item for $4,800.00 on Dec 14, 3 days earlier.");
    expect(result.reasons).toHaveLength(3);
    expect(evidence(result, "duplicateWindow", "duplicate").matches).toEqual([
      {
        requestId: bought.request.id,
        vendorId: "openai",
        at: "2026-12-14T15:12:00.000Z",
        usdCents: 480_000,
        daysApart: 3,
        sameVendor: false,
        state: "purchased",
        amountDeltaPct: 0,
      },
    ]);
  });
});

describe("a routine renewal", () => {
  const seats = {
    vendorId: "github",
    category: "dev-tools",
    item: "GitHub Team, 10 seats",
    itemKey: "github-team",
    amountCents: 40_00,
    billingCycle: "monthly",
  } as const;
  const months = ["2026-07-17", "2026-08-17", "2026-09-17", "2026-10-17", "2026-11-17"];
  const payments = months.map((day) => past(fromLocal(`${day} 10:43`), seats));
  const renewal = request({
    ...seats,
    renewalOf: payments[4].request.id,
    justification: "Monthly renewal for the platform team seats.",
  });
  const result = evaluate(renewal, context({ history: payments }));

  it("passes on its own at 99%", () => {
    expect(result.decision).toBe("APPROVE");
    expect(result.confidence).toBe(99);
    expect(result.risk).toBe(0);
    expect(result.triggered).toEqual([]);
    expect(ledger(result)).toEqual({ "never-certain": -1 });
  });

  it("says what made it easy", () => {
    expect(result.headline).toBe("Renewal at the usual price");
    expect(result.reasons.length).toBeGreaterThanOrEqual(2);
    expect(result.reasons.length).toBeLessThanOrEqual(3);
  });
});

describe("every evaluation", () => {
  const result = evaluate(request(), context());

  it("reports twelve checks in the fixed order, each with a sentence", () => {
    expect(result.checks.map((item) => item.ruleId)).toEqual(RULE_ORDER);
    for (const item of result.checks) expect(item.finding).toMatch(/^[A-Z€£].+\.$/);
  });

  it("records what it was scored with", () => {
    expect(result.provider).toBe(ENGINE_NAME);
    expect(result.policyVersion).toBe(3);
    expect(result.evaluatedAt).toBe(NOW);
    expect(evaluate(request(), context(), "2026-12-18T09:00:00.000Z").evaluatedAt).toBe("2026-12-18T09:00:00.000Z");
  });

  it("converts to dollars before comparing", () => {
    const euro = evaluate(request({ amountCents: 1_000_00, currency: "EUR" }), context());
    expect(euro.usdCents).toBe(1_080_00);
    expect(ledger(euro)).toEqual({ converted: -2 });
  });

  it("refuses to guess about an agent or a vendor it does not know", () => {
    expect(() => evaluate(request({ vendorId: "nobody" }), context())).toThrow(/vendor "nobody"/);
    expect(() => evaluate(request({ agentId: "nobody" }), context())).toThrow(/agent "nobody"/);
  });

  it("denies a blocked vendor at 99%, whatever else is wrong", () => {
    const denied = evaluate(
      request({
        agentId: "marketing-ops",
        vendorId: "leadmoor",
        category: "data",
        itemKey: "contact-list",
        amountCents: 1_950_00,
        justification: "Leads",
      }),
      context(),
    );
    expect(denied.decision).toBe("DENY");
    expect(denied.confidence).toBe(99);
    expect(denied.headline).toBe("Blocked vendor");
    expect(check(denied, "approvedVendors").status).toBe("na");
    expect(check(denied, "newVendor").status).toBe("na");
  });

  it("adds up the risk of everything that triggered, to 100 at most", () => {
    const giftCards = request({ category: "gift-cards", vendorId: "tokenquay" });
    const result = evaluate(giftCards, context());
    expect(result.checks.reduce((total, item) => total + item.risk, 0)).toBe(170);
    expect(result.risk).toBe(100);
  });

  it("comes out the same twice, and changes nothing it was given", async () => {
    await fc.assert(
      fc.property(stories(), (story) => {
        const { data } = play(story);
        for (const proposal of Object.values(data.requests)) {
          const given = freeze(contextFor(data, proposal));
          expect(evaluate(proposal, given)).toEqual(evaluate(proposal, given));
        }
      }),
      cases(40),
    );
  });

  it("lists related purchases, the same item first", () => {
    const history = [
      past(daysAgo(50), { itemKey: "log-storage", item: "Log storage" }),
      past(daysAgo(40)),
      past(daysAgo(30), { vendorId: "dell" }),
    ];
    const { similar } = evaluate(request(), context({ history }));
    expect(similar.map((item) => [item.relation, item.daysApart])).toEqual([
      ["same-item-same-vendor", 40],
      ["same-item-other-vendor", 30],
      ["same-vendor", 50],
    ]);
  });

  it("lists the most recent of them first, leaves out what was denied, and stops at six", () => {
    const storage = { itemKey: "log-storage", item: "Log storage" };
    const history = [
      past(daysAgo(50)),
      past(daysAgo(45), storage),
      past(daysAgo(40)),
      past(daysAgo(35), storage),
      past(daysAgo(30)),
      past(daysAgo(25), storage),
      past(daysAgo(20), {}, "waiting"),
      past(daysAgo(19), {}, "denied"),
    ];
    const { similar } = evaluate(request(), context({ history }));
    expect(similar.map((item) => item.daysApart)).toEqual([20, 30, 40, 50, 25, 35]);
  });

  it("starts with what the amount alone does not show, when two reasons weigh the same", () => {
    const history = [90, 60, 30].map((days) => past(daysAgo(days), { amountCents: 5_000_00 }));
    const result = evaluate(request({ amountCents: 6_500_00 }), context({ history }));
    expect(result.triggered).toEqual(["transactionLimit", "priceDeviation"]);
    expect(result.checks.filter((item) => item.risk > 0).map((item) => item.risk)).toEqual([25, 25]);
    expect(result.headline).toBe("Price is 30% above the usual");
    expect(result.reasons).toEqual([check(result, "priceDeviation").finding, check(result, "transactionLimit").finding]);
  });
});
