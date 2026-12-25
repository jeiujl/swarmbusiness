import { money } from "../format";
import { jobValue } from "../resolve";
import { dayOf, formatClock, formatSlot, formatTime, parseLocal } from "../time";
import type { LocalIso, Scenario, Shop, ShopSettings, Tech } from "../types";

/** A missing or null value leaves its token in the text, where the mistake is easy to see. */
export type TokenValues = Readonly<Record<string, string | null | undefined>>;

/**
 * Fills {shop}, {slotA} and friends. An owner who types {Shop} gets the same result. The words around
 * a token are kept grammatical whatever Settings puts in it: "a {value} job" becomes "an $890 job",
 * and a stand-in such as "the owner" gets its capital at the start of a sentence.
 */
export function fillTokens(text: string, values: TokenValues): string {
  return text.replace(
    /(\ba )?\{\s*([a-z]+)\s*\}/gi,
    (match: string, article: string | undefined, name: string, offset: number) => {
      const key = [name, name.toLowerCase()].find((candidate) => Object.hasOwn(values, candidate));
      const value = key === undefined ? null : values[key];
      if (value === null || value === undefined) return match;
      if (article) return `${article.trim()}${soundsLikeEight(value) ? "n" : ""} ${value}`;
      const opensSentence = /(?:^|[.!?…]["”’)]*\s+)$/.test(text.slice(0, offset));
      return opensSentence && /^(?:a|the) /.test(value)
        ? value.charAt(0).toUpperCase() + value.slice(1)
        : value;
    },
  );
}

/** Figures read out with a vowel up front: $890, $8,400, 8:30, $11,500 and $18. */
function soundsLikeEight(value: string): boolean {
  return /^\$?(?:8|1[18](?!\d))/.test(value);
}

/** The page headline for a scenario that has not been played yet. */
export function headline(
  scenario: Scenario,
  shop: Shop,
  settings: ShopSettings,
): { headline: string; sub: string } {
  const values: TokenValues = {
    time: formatClock(scenario.missedAt),
    shop: shop.shortName,
    value: scenario.issueId ? money(valueOf(scenario.issueId, settings)) : null,
  };
  return {
    headline: fillTokens(scenario.hook.headline, values),
    sub: fillTokens(scenario.hook.sub, values),
  };
}

export function valueOf(issueId: string, settings: ShopSettings): number {
  return jobValue({ issueId, valueOverride: null }, settings);
}

/** What a text quotes: 15% either side of the figure in Settings, rounded to $5. */
export function priceRange(value: number): { low: number; high: number } {
  const toFive = (amount: number) => Math.round(amount / 5) * 5;
  return { low: toFive(value * 0.85), high: toFive(value * 1.15) };
}

/** "Marco" from "Marco D.", the way a text would put it. */
export function firstNameOf(tech: Tech): string {
  return tech.name.replace(/\s+\p{L}\.?$/u, "");
}

/** A time the way people thumb it in: "8:30", or just "8" on the hour. */
function thumbed(value: LocalIso): string {
  return formatTime(value)
    .replace(/ [AP]M$/, "")
    .replace(/:00$/, "");
}

/**
 * Both offered times as the caller would type them. The day only comes up when the clock time alone
 * would not say which of the two is meant.
 */
export function thumbedPair(a: LocalIso, b: LocalIso, now: LocalIso): [string, string] {
  if (thumbed(a) !== thumbed(b)) return [thumbed(a), thumbed(b)];
  const precise = (value: LocalIso) =>
    dayOf(a) === dayOf(b)
      ? `${thumbed(value)}${parseLocal(value).getHours() < 12 ? "am" : "pm"}`
      : `${dayWord(value, now).toLowerCase()} at ${thumbed(value)}`;
  return [precise(a), precise(b)];
}

/** "tonight", "tomorrow" or "Monday": the half of a slot that is not the clock time. */
function dayWord(value: LocalIso, now: LocalIso): string {
  return formatSlot(value, now).slice(formatTime(value).length + 1);
}

/** "8:30 PM or 9:15 PM tonight". Nobody says the day twice, or calls one afternoon today and tonight. */
export function spokenChoice(a: LocalIso, b: LocalIso, now: LocalIso): string {
  const day = dayWord(a, now);
  return day === dayWord(b, now) || dayOf(a) === dayOf(b)
    ? `${formatTime(a)} or ${formatTime(b)} ${day}`
    : `${formatSlot(a, now)} or ${formatSlot(b, now)}`;
}
