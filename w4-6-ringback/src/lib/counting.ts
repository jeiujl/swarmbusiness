import { opensOn } from "./hours";
import { formatClock } from "./time";
import { WEEK_FROM_MONDAY, weekdayName } from "./trends";
import type { OpeningTimes } from "./types";

/** What each number means, for the owner who asks. The rules themselves live in `lib/metrics`. */
export interface CountingRule {
  term: string;
  rule: string;
}

export const COUNTING_RULES: readonly CountingRule[] = [
  {
    term: "Missed call",
    rule: "The phone rang out or went to voicemail. Spam never counts.",
  },
  {
    term: "After hours",
    rule: "The call came in while the shop was closed, by the business hours and holidays in Settings. From closing time on, the shop counts as closed.",
  },
  {
    term: "Conversation",
    rule: "The caller texted back about real work. Wrong numbers and people who opted out do not count.",
  },
  {
    term: "Booked job",
    rule: "A conversation that ended with a visit on the schedule. Moving a visit the shop had already won does not count.",
  },
  {
    term: "Recovered revenue",
    rule: "The value of those booked jobs, added up. A price set by hand on the job comes first, then the price in Settings. Every value is a demo estimate, not an invoice.",
  },
  {
    term: "Open quote",
    rule: "A price range the customer has not answered yet. It is shown beside recovered revenue and never added to it.",
  },
];

/**
 * Business hours the way they are painted on a door, for the line that "after hours" is measured
 * against: "Monday to Friday 7:30 AM to 5:30 PM, Saturday 9:00 AM to 2:00 PM".
 */
export function describeHours({ hours: week, holidays }: OpeningTimes): string {
  const runs: { days: number[]; hours: string }[] = [];
  for (const index of WEEK_FROM_MONDAY) {
    const day = week[index];
    const hours = opensOn(day) ? `${formatClock(day.from)} to ${formatClock(day.to)}` : "";
    const last = runs.at(-1);
    if (last?.hours === hours) last.days.push(index);
    else runs.push({ days: [index], hours });
  }
  const open = runs.filter((run) => run.hours !== "");
  if (open.length === 0) return "closed all week";
  const usual = open.map((run) => `${nameDays(run.days)} ${run.hours}`).join(", ");
  return holidays === null ? usual : `${usual}, closed on public holidays`;
}

/** "Open Monday to Friday 8:00 AM to 6:00 PM, closed on public holidays." */
export function hoursSentence(opening: OpeningTimes): string {
  return opening.hours.some(opensOn) ? `Open ${describeHours(opening)}.` : "Closed all week.";
}

function nameDays(days: readonly number[]): string {
  const [first = 0] = days;
  const last = days.at(-1) ?? first;
  if (days.length === 7) return "every day";
  if (days.length === 1) return weekdayName(first);
  return `${weekdayName(first)} ${days.length === 2 ? "and" : "to"} ${weekdayName(last)}`;
}
