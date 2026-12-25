import { describe, expect, it } from "vitest";
import { evaluate } from "@/lib/engine";
import type { CategoryId } from "@/lib/types";
import { check, context, evidence, request } from "./support";

describe("blocked categories", () => {
  const giftCards = request({ category: "gift-cards", itemKey: "gift-cards", item: "Prepaid gift cards" });

  it("denies a category on the list and nothing else", () => {
    expect(check(evaluate(giftCards, context()), "blockedCategories")).toMatchObject({ status: "deny", risk: 100 });
    expect(check(evaluate(request(), context()), "blockedCategories")).toMatchObject({ status: "pass", risk: 0 });
  });

  it("follows the list and the switch", () => {
    const only = (rules: object) =>
      check(evaluate(giftCards, context({ rules: { blockedCategories: rules } })), "blockedCategories").status;
    expect(only({ categories: ["crypto"] })).toBe("pass");
    expect(only({ enabled: false })).toBe("off");
  });
});

describe("agent scope", () => {
  const outside = request({ category: "advertising", itemKey: "search-ads" });

  it("sends a category the owner has not allowed to review", () => {
    const result = evaluate(outside, context());
    expect(check(result, "agentScope")).toMatchObject({ status: "review", risk: 30 });
    expect(evidence(result, "agentScope", "scope")).toMatchObject({ category: "advertising", frozen: false });
  });

  it("says what the owner does allow, or that it is nothing yet", () => {
    const finding = (allowedCategories: CategoryId[]) =>
      check(evaluate(outside, context({ agents: { "dev-infra": { allowedCategories } } })), "agentScope").finding;
    expect(finding(["cloud", "dev-tools"])).toBe(
      "Priyanka Raman lets the Dev Infra Agent buy cloud infrastructure and developer tools, but not advertising.",
    );
    expect(finding([])).toBe(
      "Priyanka Raman has not allowed the Dev Infra Agent to buy anything yet, including advertising.",
    );
  });

  it("passes what the owner allows", () => {
    expect(check(evaluate(request(), context()), "agentScope").status).toBe("pass");
  });

  it("can deny and can be off", () => {
    expect(check(evaluate(outside, context({ rules: { agentScope: { action: "DENY" } } })), "agentScope").status).toBe(
      "deny",
    );
    expect(check(evaluate(outside, context({ rules: { agentScope: { enabled: false } } })), "agentScope").status).toBe(
      "off",
    );
  });

  it("denies a frozen agent even when the rule is off", () => {
    for (const enabled of [true, false]) {
      const result = evaluate(
        request(),
        context({ agents: { "dev-infra": { frozen: true } }, rules: { agentScope: { enabled } } }),
      );
      expect(check(result, "agentScope")).toMatchObject({ status: "deny", risk: 100 });
      expect(result).toMatchObject({ decision: "DENY", confidence: 99 });
      expect(evidence(result, "agentScope", "scope").frozen).toBe(true);
    }
  });
});
