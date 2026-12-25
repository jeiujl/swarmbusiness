import type { PolicyRules } from "@/lib/types";
import { type Check, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import * as words from "../words/context";

const OFF_HOURS = 10;

export function businessHours(facts: Facts, rules: PolicyRules): Check {
  const rule = rules.businessHours;
  if (!rule.enabled) return off("businessHours");
  const { hour, minute, weekday } = facts.submitted;
  const evidence = { kind: "hours", hour, minute, weekday, startHour: rule.startHour, endHour: rule.endHour } as const;

  const isWeekend = weekday === 0 || weekday === 6;
  const isDayOff = rule.weekdaysOnly && isWeekend;
  const isWorkingTime = !isDayOff && hour >= rule.startHour && hour < rule.endHour;
  if (isWorkingTime) return pass("businessHours", words.workingHours(facts), evidence);
  return facts.usdCents > rule.aboveCents
    ? trigger("businessHours", rule.action, OFF_HOURS, words.offHours(facts, rule, isDayOff), evidence)
    : pass("businessHours", words.smallOffHours(facts, rule.aboveCents), evidence);
}
