import { isoDay, longDate, shortDate } from "@/lib/format";

/** Spans of days to look back over, the same in the ledger and in every report. */

export const PERIODS = [
  { value: "", label: "Any time" },
  { value: "today", label: "Today" },
  { value: "week", label: "This week" },
  { value: "last-week", label: "Last week" },
  { value: "30", label: "Last 30 days" },
  { value: "month", label: "This month" },
  { value: "last-month", label: "Last month" },
  { value: "90", label: "Last 90 days" },
] as const;

export interface Span {
  /** First and last day, as yyyy-mm-dd. Null means as far back as there is. */
  from: string | null;
  to: string;
  /** As many days again, right before it, to compare with. */
  before: { from: string; to: string } | null;
}

const shifted = (day: Date, days: number) => new Date(day.getFullYear(), day.getMonth(), day.getDate() + days);

function lengthOf(first: Date, last: Date): number {
  return Math.round((shifted(last, 0).getTime() - shifted(first, 0).getTime()) / 86_400_000) + 1;
}

/** The days a period covers today. Something it does not know covers everything. */
export function spanOf(period: string, now: Date): Span {
  const monday = shifted(now, -((now.getDay() + 6) % 7));
  const days: Record<string, [first: Date, last: Date]> = {
    today: [now, now],
    week: [monday, now],
    "last-week": [shifted(monday, -7), shifted(monday, -1)],
    "30": [shifted(now, -29), now],
    month: [new Date(now.getFullYear(), now.getMonth(), 1), now],
    "last-month": [new Date(now.getFullYear(), now.getMonth() - 1, 1), new Date(now.getFullYear(), now.getMonth(), 0)],
    "90": [shifted(now, -89), now],
  };
  const known = days[period];
  if (!known) return { from: null, to: isoDay(now), before: null };
  const [first, last] = known;
  const length = lengthOf(first, last);
  return {
    from: isoDay(first),
    to: isoDay(last),
    before: { from: isoDay(shifted(first, -length)), to: isoDay(shifted(first, -1)) },
  };
}

/** Is this moment on one of those days, on the calendar people here use? */
export function inSpan(moment: string, { from, to }: Pick<Span, "from" | "to">): boolean {
  const day = isoDay(new Date(moment));
  return day <= to && (from === null || day >= from);
}

/** "December 14 to 20, 2026" */
export function spanWords({ from, to }: Pick<Span, "from" | "to">): string {
  if (from === null) return `Everything up to ${longDate(to)}`;
  if (from === to) return longDate(to);
  const [year, month] = from.split("-");
  if (!to.startsWith(year)) return `${longDate(from)} to ${longDate(to)}`;
  const start = longDate(from).replace(`, ${year}`, "");
  return to.startsWith(`${year}-${month}`)
    ? `${start} to ${Number(to.slice(8))}, ${year}`
    : `${start} to ${longDate(to)}`;
}

/** "Dec 14 to Dec 20" */
export const spanShort = ({ from, to }: Pick<Span, "from" | "to">): string =>
  from === null ? `Up to ${shortDate(to)}` : from === to ? shortDate(to) : `${shortDate(from)} to ${shortDate(to)}`;
