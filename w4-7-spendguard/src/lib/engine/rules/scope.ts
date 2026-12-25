import type { PolicyRules } from "@/lib/types";
import { type Check, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import * as words from "../words/scope";

const DENIED = 100;
const OUTSIDE_SCOPE = 30;

export function blockedCategories(facts: Facts, rules: PolicyRules): Check {
  const rule = rules.blockedCategories;
  if (!rule.enabled) return off("blockedCategories");
  return rule.categories.includes(facts.request.category)
    ? trigger("blockedCategories", "DENY", DENIED, words.blockedCategory(facts))
    : pass("blockedCategories", words.openCategory(facts));
}

export function agentScope(facts: Facts, rules: PolicyRules): Check {
  const { category } = facts.request;
  const { allowedCategories: allowed, frozen } = facts.agent;
  const evidence = { kind: "scope", category, allowed, frozen } as const;
  // Freezing is a person's decision about one agent, so it holds whether or not the scope rule is on.
  if (frozen) return trigger("agentScope", "DENY", DENIED, words.frozen(facts), evidence);
  if (!rules.agentScope.enabled) return off("agentScope");
  return allowed.includes(category)
    ? pass("agentScope", words.inScope(facts), evidence)
    : trigger("agentScope", rules.agentScope.action, OUTSIDE_SCOPE, words.outOfScope(facts), evidence);
}
