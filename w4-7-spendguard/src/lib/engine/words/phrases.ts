import { CATEGORY_LABEL } from "@/lib/data/categories";
import { formatMoney } from "@/lib/money";
import { DAY, formatDate, formatDay, HOUR, localParts, MINUTE } from "@/lib/time";
import type { Agent, CategoryId, Company, Iso } from "@/lib/types";
import type { Facts } from "../facts";

/** The tenant's name as people say it: "Marrowby", not "Marrowby Freight". */
export const shortName = (company: Company): string => company.name.split(" ")[0];

/** "the Procurement Agent" */
export const theAgent = (agent: Pick<Agent, "name">): string => `the ${agent.name}`;

export const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "1 order", "3 orders" */
export function count(total: number, singular: string, plural = `${singular}s`): string {
  return `${total} ${total === 1 ? singular : plural}`;
}

/** "the last hour", "the last 48 hours" */
export const theLast = (total: number, unit: string): string => `the last ${total === 1 ? unit : count(total, unit)}`;

/** "a", "a and b", "a, b, and c" */
export function list(items: readonly string[]): string {
  if (items.length <= 2) return items.join(" and ");
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

/** A category inside a sentence: "gift cards", but still "SaaS subscriptions" and "API credits". */
export function categoryWords(category: CategoryId): string {
  const label = CATEGORY_LABEL[category];
  return /^[A-Z][a-z]+\b/.test(label) && !label.startsWith("SaaS") ? label.charAt(0).toLowerCase() + label.slice(1) : label;
}

/** "$4,800.00", or "$1,350.00 (€1,250.00)" when the invoice is in another currency. */
export function price({ request, usdCents }: Pick<Facts, "request" | "usdCents">): string {
  const dollars = formatMoney(usdCents);
  return request.currency === "USD" ? dollars : `${dollars} (${formatMoney(request.amountCents, request.currency)})`;
}

/** "Dec 14", with the year only when it is not the year being read in: "Dec 14, 2025". */
export function day(iso: Iso, seenFrom: Iso): string {
  return localParts(iso).year === localParts(seenFrom).year ? formatDay(iso) : formatDate(iso);
}

/** "3 days", "5 hours", "40 minutes". Within a day it counts time; beyond that it counts dates, as a reader would. */
export function span(from: Iso, to: Iso, days: number): string {
  const ms = Date.parse(to) - Date.parse(from);
  if (ms >= DAY) return count(days, "day");
  if (ms >= HOUR) return count(Math.floor(ms / HOUR), "hour");
  if (ms >= MINUTE) return count(Math.floor(ms / MINUTE), "minute");
  return "moments";
}

/** An hour of the day: "7 AM", "noon", "midnight". */
export function hourWords(hour: number): string {
  if (hour % 24 === 0) return "midnight";
  if (hour === 12) return "noon";
  return `${hour % 12} ${hour < 12 ? "AM" : "PM"}`;
}
