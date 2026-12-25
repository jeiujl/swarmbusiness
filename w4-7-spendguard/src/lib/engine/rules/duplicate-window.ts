import { addMs, DAY, HOUR } from "@/lib/time";
import type { CheckEvidence, HistoryEntry, Iso, PolicyRules, Review } from "@/lib/types";
import { calendarDays } from "../calendar";
import { type Check, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import { isLive } from "../history";
import { percentChange } from "../percent";
import { isRenewal, lastPaid } from "../renewal";
import * as words from "../words/duplicate";

const SAME_VENDOR = 45;
const OTHER_VENDOR = 35;
const RESUBMITTED = 40;

/** Top-ups and metered bills recur by nature, so only one that comes right after another is suspicious. */
const USAGE_WINDOW = 48 * HOUR;

export type DuplicateEvidence = Extract<CheckEvidence, { kind: "duplicate" }>;

/** An earlier request that could be the same purchase. */
export interface Match {
  entry: HistoryEntry;
  /** The verdict of the person who turned it down, if that is what happened to it. */
  denial: Review | null;
  daysApart: number;
  sameVendor: boolean;
  sameItem: boolean;
}

export function duplicateWindow(facts: Facts, rules: PolicyRules): Check {
  const rule = rules.duplicateWindow;
  if (!rule.enabled) return off("duplicateWindow");

  const matches = findMatches(facts, rule.days);
  if (matches.length === 0) return pass("duplicateWindow", words.noDuplicate(facts, lastPaid(facts), rule.days));

  const evidence: DuplicateEvidence = { kind: "duplicate", matches: matches.map((match) => describe(match, facts)) };
  const [latest] = matches;
  return trigger("duplicateWindow", rule.action, riskOf(latest), words.duplicate(facts, latest), evidence);
}

/** Every earlier request within the window that this one may repeat, most recent first. */
function findMatches(facts: Facts, days: number): Match[] {
  const { request, history, usdCents } = facts;
  // Days on the calendar decide, but most of the history is far too old and a look at the clock rules that out.
  const longAgo = addMs(request.submittedAt, -(days + 2) * DAY);
  const isRecent = (entry: HistoryEntry) => (entry.review?.at ?? entry.request.submittedAt) >= longAgo;
  const sameItem = history.sameItem.filter((entry) => isRecent(entry) && repeatsItem(entry, facts, days));
  const sameCharge = history.sameVendor.filter(
    (entry) =>
      isRecent(entry) &&
      entry.request.itemKey !== request.itemKey &&
      entry.usdCents === usdCents &&
      repeatsPurchase(entry, facts, days),
  );
  return [...sameItem, ...sameCharge]
    .map((entry) => toMatch(entry, facts))
    .sort((a, b) => Date.parse(b.entry.request.submittedAt) - Date.parse(a.entry.request.submittedAt));
}

function repeatsItem(entry: HistoryEntry, facts: Facts, days: number): boolean {
  // A person's "no" holds for the whole window, whatever the billing cycle: an agent must not retry until it gets through.
  const denial = denialOf(entry);
  return denial ? daysSince(denial.at, facts) <= days : repeatsPurchase(entry, facts, days);
}

function repeatsPurchase(entry: HistoryEntry, facts: Facts, days: number): boolean {
  const { request } = facts;
  if (!isLive(entry) || entry.request.category !== request.category) return false;
  if (daysSince(entry.request.submittedAt, facts) > days) return false;
  if (isMetered(entry, facts)) return elapsed(entry, facts) <= USAGE_WINDOW;
  return !isRenewal(entry, facts);
}

const denialOf = ({ review }: HistoryEntry): Review | null => (review?.verdict === "DENIED" ? review : null);

const isMetered = (entry: HistoryEntry, { request }: Facts): boolean =>
  request.billingCycle === "usage" || entry.request.billingCycle === "usage";

function riskOf(match: Match): number {
  if (match.denial) return RESUBMITTED;
  return match.sameVendor ? SAME_VENDOR : OTHER_VENDOR;
}

function toMatch(entry: HistoryEntry, facts: Facts): Match {
  return {
    entry,
    denial: denialOf(entry),
    daysApart: daysSince(entry.request.submittedAt, facts),
    sameVendor: entry.request.vendorId === facts.request.vendorId,
    sameItem: entry.request.itemKey === facts.request.itemKey,
  };
}

function describe({ entry, daysApart, sameVendor }: Match, { usdCents }: Facts): DuplicateEvidence["matches"][number] {
  return {
    requestId: entry.request.id,
    vendorId: entry.request.vendorId,
    at: entry.request.submittedAt,
    usdCents: entry.usdCents,
    daysApart,
    sameVendor,
    state: entry.state,
    amountDeltaPct: percentChange(entry.usdCents, usdCents),
  };
}

const daysSince = (at: Iso, { request, company }: Facts): number => calendarDays(at, request.submittedAt, company.timeZone);

const elapsed = (entry: HistoryEntry, { request }: Facts): number =>
  Date.parse(request.submittedAt) - Date.parse(entry.request.submittedAt);
