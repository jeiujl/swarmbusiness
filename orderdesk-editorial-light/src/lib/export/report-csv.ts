import { toCsv, UTF8_BOM } from "@/lib/csv";
import { safeFileName } from "@/lib/export/filenames";
import type { Report, Table } from "@/lib/export/report-model";

/** A report's tables as spreadsheets. They have every row, and numbers a spreadsheet can add up. */

/** Tables with something in them, in the order they are on paper. */
export const tablesOf = ({ sections }: Report): Table[] =>
  sections.map(({ table }) => table).filter(({ csv }) => csv.rows.length > 0);

export const tableCsv = ({ csv }: Table): string =>
  UTF8_BOM +
  toCsv(
    csv.rows,
    csv.header.map((header, at) => ({ header, value: (row) => row[at] })),
  );

/** "Margin by account 2026-12-14 to 2027-01-12.csv" */
export const tableFileName = (report: Report, { name }: Table): string =>
  `${safeFileName([report.subject, name, report.days].filter(Boolean).join(" "))}.csv`;
