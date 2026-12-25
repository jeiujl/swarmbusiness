import type { Entry, HistorySummary } from "@/lib/history/types";
import type { Memory, Nudge, SimTime, Task, CalendarEvent } from "@/lib/sim/types";

/* Everything a report needs, worked out once, so the page, the HTML file and the PDF always agree. */

export type ReportOptions = {
  from: SimTime;
  to: SimTime;
  /** Dollars an hour, for the value-of-time line. Left out of the report when missing. */
  hourly?: number;
  paper?: "letter" | "a4";
};

export type Report = {
  title: string;
  /** "December 1 to 31, 2025" */
  period: string;
  generatedAt: SimTime;
  options: ReportOptions;
  /** The headline in a sentence or two, written from the numbers. */
  opening: string[];
  summary: HistorySummary;
  /** The same length of time just before, for comparison. Missing when there isn't enough history. */
  previous?: HistorySummary;
  /** A few entries worth retelling. */
  highlights: Entry[];
  entries: Entry[];
  memories: Memory[];
  upcoming: { events: CalendarEvent[]; nudges: Nudge[]; tasks: Task[] };
  /** How the estimates were made, in plain words. Always printed. */
  notes: string[];
};
