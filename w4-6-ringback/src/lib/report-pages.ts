import type { OpenJob, Report, ReportJob } from "./report";

/**
 * Which part of the report goes on which sheet. Browsers disagree about where a page may break and
 * whether a table's header comes back on the next one, so the report arrives already cut into Letter
 * pages: what is on screen, on paper and in a PDF is the same.
 */

/** Sizes in CSS pixels, 96 to the inch. Whatever draws a page has to keep to them. */
export const SHEET = {
  width: 816,
  height: 1056,
  /** What a page after the first can hold, between its running head and its foot. */
  body: 888,
  /** Between two sections. */
  gap: 32,
  /** A section's title and the sentence under it. */
  title: 60,
  /** Column names, one line of a table, and the line with the total. */
  columns: 28,
  row: 23,
  total: 34,
  /** "How this is counted", at its longest. */
  counting: 388,
} as const;

/** Fewer lines than this at the foot of a page are not worth starting a table for. */
const WORTH_STARTING = 6;
/** A total never stands alone at the top of a page. */
const WITH_TOTAL = 2;

export interface TablePart<Row> {
  rows: readonly Row[];
  /** Starts the table. Every later part says that it goes on. */
  first: boolean;
  /** Ends it, with the total where there is one. */
  last: boolean;
}

export type ReportSection =
  | ({ kind: "jobs" } & TablePart<ReportJob>)
  | ({ kind: "open" } & TablePart<OpenJob>)
  | { kind: "counting" };

/** Every page after the first, which is always the summary. */
export function pagesAfterSummary(report: Pick<Report, "jobs" | "open">): ReportSection[][] {
  const pages: ReportSection[][] = [];
  let left = 0;

  const turnPage = () => {
    pages.push([]);
    left = SHEET.body;
  };
  const place = (section: ReportSection, height: number) => {
    pages.at(-1)?.push(section);
    left -= height + SHEET.gap;
  };

  const flow = <Row>(
    rows: readonly Row[],
    ending: number,
    section: (part: TablePart<Row>) => ReportSection,
  ) => {
    const height = (count: number, end = ending) =>
      count === 0 ? SHEET.title : SHEET.title + SHEET.columns + count * SHEET.row + end;
    // A table that fits on one page is never cut in two.
    const whole = height(rows.length);
    if (whole > left && (whole <= SHEET.body || left < height(WORTH_STARTING, 0))) turnPage();

    let rest = rows;
    let first = true;
    while (height(rest.length) > left) {
      const room = Math.floor((left - height(1, 0)) / SHEET.row) + 1;
      const taken = Math.min(room, rest.length - WITH_TOTAL);
      place(section({ rows: rest.slice(0, taken), first, last: false }), height(taken, 0));
      rest = rest.slice(taken);
      first = false;
      turnPage();
    }
    place(section({ rows: rest, first, last: true }), height(rest.length));
  };

  flow(report.jobs, SHEET.total, (part) => ({ kind: "jobs", ...part }));
  flow(report.open, 0, (part) => ({ kind: "open", ...part }));
  if (SHEET.counting > left) turnPage();
  place({ kind: "counting" }, SHEET.counting);
  return pages;
}
