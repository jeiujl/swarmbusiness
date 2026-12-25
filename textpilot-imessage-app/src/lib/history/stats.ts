import { DAY, dayStart, weekday } from "@/lib/sim/clock";
import type { SimTime } from "@/lib/sim/types";
import { ENTRY_KINDS, type Entry, type EntryFilter, type EntryKind, type HistorySummary } from "./types";

/**
 * How long each kind of errand takes without help, in minutes.
 *
 * PLACEHOLDER: these are our own rough estimates, not research. Everything that
 * uses them has to call them estimates and let people change them.
 */
export const TIME_BY_HAND: Record<EntryKind, { minutes: number; why: string }> = {
  booking: { minutes: 14, why: "Compare a few places, check who can come, fill in the form" },
  reminder: { minutes: 1, why: "Open an app, pick a list, set the time" },
  message: { minutes: 3, why: "Find the details, write it, send it" },
  split: { minutes: 8, why: "Read the receipt, do the sums, ask for the money" },
  watch: { minutes: 25, why: "Check the price every day for a couple of weeks" },
  briefing: { minutes: 6, why: "Open weather, calendar, mail and your list" },
  package: { minutes: 4, why: "Find the number, open the carrier’s site, check again later" },
  prep: { minutes: 18, why: "Dig through notes and old email" },
  calendar: { minutes: 4, why: "Check for clashes, add it, invite people" },
  list: { minutes: 1, why: "Open the list, type it" },
  memory: { minutes: 1, why: "Write it down somewhere you’ll find it" },
  answer: { minutes: 2, why: "Look it up" },
};

export const minutesByHand = (e: Entry) => (e.status === "done" || e.status === "scheduled" ? TIME_BY_HAND[e.kind].minutes : 0);

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

const haystack = new WeakMap<Entry, string>();
function textOf(e: Entry): string {
  let s = haystack.get(e);
  if (s === undefined) {
    s = fold([e.ask, e.title, e.detail, e.place, e.automation, e.kind, ...e.people, ...e.thread.map((l) => l.text)].filter(Boolean).join(" "));
    haystack.set(e, s);
  }
  return s;
}

export function matches(e: Entry, f: EntryFilter): boolean {
  if (f.kinds?.length && !f.kinds.includes(e.kind)) return false;
  if (f.statuses?.length && !f.statuses.includes(e.status)) return false;
  if (f.person && !e.people.includes(f.person)) return false;
  if (f.from !== undefined && e.at < dayStart(f.from)) return false;
  if (f.to !== undefined && e.at >= dayStart(f.to) + DAY) return false;
  if (f.money && !e.amount && !e.saved) return false;
  if (f.via && (f.via === "automation") !== Boolean(e.automation)) return false;
  const words = f.q ? fold(f.q).split(/\s+/).filter(Boolean) : [];
  return words.every((w) => textOf(e).includes(w));
}

export const filterEntries = (entries: Entry[], f: EntryFilter) => entries.filter((e) => matches(e, f));

export function summarise(entries: Entry[], from: SimTime, to: SimTime): HistorySummary {
  const first = dayStart(from);
  const days = Math.max(1, Math.round((dayStart(to) - first) / DAY) + 1);
  const byDay = Array.from({ length: days }, (_, i) => ({ day: first + i * DAY, count: 0, minutes: 0 }));
  const byKind = new Map(ENTRY_KINDS.map((kind) => [kind, { kind, count: 0, minutes: 0 }]));
  const byHour = Array.from({ length: 7 }, () => Array<number>(24).fill(0));
  const people = new Map<string, number>();
  const s: HistorySummary = {
    from: first, to: first + (days - 1) * DAY, entries: 0, done: 0, texts: 0, minutes: 0, byKind: [], byDay, byHour,
    approvals: { asked: 0, yes: 0, edited: 0, no: 0, waiting: 0 }, spent: {}, saved: {}, people: [], byAutomation: 0,
  };

  for (const e of entries) {
    const d = byDay[Math.floor((e.at - first) / DAY)];
    if (!d || e.at < first) continue;
    const minutes = minutesByHand(e);
    const k = byKind.get(e.kind)!;
    const currency = e.currency ?? "USD";
    s.entries += 1;
    s.texts += e.texts;
    s.minutes += minutes;
    if (e.status === "done") s.done += 1;
    if (e.automation) s.byAutomation += 1;
    d.count += 1;
    d.minutes += minutes;
    k.count += 1;
    k.minutes += minutes;
    byHour[weekday(e.at)][new Date(e.at).getUTCHours()] += 1;
    if (e.approval !== "not-needed") {
      s.approvals.asked += 1;
      s.approvals[e.approval] += 1;
    }
    if (e.amount && e.status === "done") s.spent[currency] = (s.spent[currency] ?? 0) + e.amount;
    if (e.saved && e.status === "done") s.saved[currency] = (s.saved[currency] ?? 0) + e.saved;
    for (const name of e.people) people.set(name, (people.get(name) ?? 0) + 1);
  }

  s.byKind = [...byKind.values()].sort((a, b) => b.count - a.count);
  s.people = [...people].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  return s;
}
