/**
 * Twelve weeks at Pecatonica Supply, all three branches. SAMPLE DATA: the company
 * is made up and so are these numbers. Say so wherever they are shown.
 *
 * They are meant to look like a real change of habit. The first week on the new
 * desk is slower per request, because people check everything twice. Some quotes
 * are still typed at the counter in week twelve. Weather, holidays and people
 * being away move the numbers more than the software does in any one week.
 */

export interface HistoryWeek {
  week: number;
  /** Requests for a price that came in. */
  requests: number;
  /** Hours from a request arriving to its quote going out. Half were faster. */
  turnaround: number;
  /** Hours everyone spent quoting, by hand and on the desk together. */
  quotingHours: number;
  /** Percent margin on lines where the price asked for, or last paid, was under the floor. */
  shortLineMargin: number;
  /** What else happened that week. */
  note?: string;
}

/** The first week with OrderDesk. */
export const FIRST_WEEK = 5;

export const HISTORY: HistoryWeek[] = [
  { week: 1, requests: 188, turnaround: 5.2, quotingHours: 51, shortLineMargin: 16.8 },
  { week: 2, requests: 203, turnaround: 4.6, quotingHours: 54, shortLineMargin: 17.9 },
  { week: 3, requests: 241, turnaround: 7.4, quotingHours: 69, shortLineMargin: 15.6, note: "Storm damage work, phones all day" },
  { week: 4, requests: 196, turnaround: 5.5, quotingHours: 53, shortLineMargin: 17.2 },
  { week: 5, requests: 194, turnaround: 5.1, quotingHours: 56, shortLineMargin: 18.4, note: "First week on the desk, everything checked twice" },
  { week: 6, requests: 207, turnaround: 3.3, quotingHours: 39, shortLineMargin: 20.7 },
  { week: 7, requests: 171, turnaround: 2.1, quotingHours: 25, shortLineMargin: 21.9, note: "Short week, holiday on Monday" },
  { week: 8, requests: 212, turnaround: 2.9, quotingHours: 34, shortLineMargin: 20.2, note: "One rep out all week" },
  { week: 9, requests: 256, turnaround: 3.4, quotingHours: 38, shortLineMargin: 21.1, note: "Cold snap, no-heat calls" },
  { week: 10, requests: 204, turnaround: 1.7, quotingHours: 24, shortLineMargin: 22.6 },
  { week: 11, requests: 187, turnaround: 1.9, quotingHours: 21, shortLineMargin: 21.4 },
  { week: 12, requests: 209, turnaround: 1.6, quotingHours: 23, shortLineMargin: 22.3 },
];

const average = (weeks: HistoryWeek[], of: (week: HistoryWeek) => number) =>
  weeks.reduce((total, week) => total + of(week), 0) / weeks.length;

export interface HistorySide {
  weeks: number;
  requests: number;
  turnaround: number;
  /** Per request, so busy weeks and quiet ones compare. */
  minutesPerRequest: number;
  shortLineMargin: number;
}

function side(weeks: HistoryWeek[]): HistorySide {
  const requests = weeks.reduce((total, week) => total + week.requests, 0);
  const hours = weeks.reduce((total, week) => total + week.quotingHours, 0);
  return {
    weeks: weeks.length,
    requests,
    turnaround: average(weeks, (week) => week.turnaround),
    minutesPerRequest: (hours * 60) / requests,
    shortLineMargin: average(weeks, (week) => week.shortLineMargin),
  };
}

/** Before, and the last four weeks: the same number of weeks on both sides, learning left out. */
export const HISTORY_BEFORE = side(HISTORY.filter(({ week }) => week < FIRST_WEEK));
export const HISTORY_AFTER = side(HISTORY.slice(-(FIRST_WEEK - 1)));
