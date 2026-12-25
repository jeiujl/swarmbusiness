import { CALL_TYPE_LABEL, JOB_STATUS_LABEL, OUTCOME_LABEL, URGENCY_LABEL } from "./labels";
import { dayOf, formatTime } from "./time";
import type { DateRange, ResolvedCall, Shop } from "./types";

export type CsvCell = string | number | null;

/** Excel only reads a CSV as UTF-8 when it starts with a byte order mark. */
const BYTE_ORDER_MARK = "\uFEFF";

/**
 * Spreadsheets run a cell that starts with one of these as a formula. Caller names and notes come
 * from strangers, so such text is stored with a leading apostrophe, which spreadsheets hide.
 */
const FORMULA_START = /^[\t\r\n ]*[=+\-@]/;

function encode(cell: CsvCell): string {
  if (cell === null) return "";
  if (typeof cell === "number") return Number.isFinite(cell) ? String(cell) : "";
  const text = FORMULA_START.test(cell) ? `'${cell}` : cell;
  return /[",\r\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

/** RFC 4180 rows, ready to save as a file. */
export function toCsv(rows: readonly (readonly CsvCell[])[]): string {
  return BYTE_ORDER_MARK + rows.map((row) => row.map(encode).join(",")).join("\r\n") + "\r\n";
}

const CALL_COLUMNS: readonly { title: string; cell: (call: ResolvedCall) => CsvCell }[] = [
  { title: "Call ID", cell: (call) => call.id },
  { title: "Date", cell: (call) => dayOf(call.at) },
  { title: "Time", cell: (call) => formatTime(call.at) },
  { title: "Call type", cell: (call) => CALL_TYPE_LABEL[call.type] },
  { title: "After hours", cell: (call) => (call.afterHours ? "Yes" : "No") },
  { title: "Caller", cell: (call) => call.caller.firstName },
  { title: "Number", cell: (call) => call.caller.maskedNumber },
  { title: "Area", cell: (call) => call.caller.area },
  { title: "Issue", cell: (call) => call.issueLabel },
  { title: "Urgency", cell: (call) => URGENCY_LABEL[call.urgency] },
  { title: "Text-back (seconds)", cell: (call) => call.textBackSec },
  { title: "Caller replied", cell: (call) => (call.replied ? "Yes" : "No") },
  { title: "Outcome", cell: (call) => OUTCOME_LABEL[call.outcome] },
  { title: "Job ID", cell: (call) => call.job?.id ?? null },
  { title: "Job status", cell: (call) => (call.job ? JOB_STATUS_LABEL[call.job.status] : null) },
  { title: "Arrival date", cell: (call) => (call.job?.slot ? dayOf(call.job.slot.start) : null) },
  {
    title: "Arrival time",
    cell: (call) => (call.job?.slot ? formatTime(call.job.slot.start) : null),
  },
  { title: "Tech", cell: (call) => call.job?.techName ?? null },
  { title: "Estimated value ($)", cell: (call) => call.value },
  {
    title: "Moved visit",
    cell: (call) => (call.job ? (call.job.rescheduled ? "Yes" : "No") : null),
  },
  { title: "Note", cell: (call) => call.note },
  // The file outlives the screen it came from, so every row says that it is not a real call.
  {
    title: "Data source",
    cell: (call) => (call.source === "seed" ? "Seeded demo data" : "Simulated in this demo"),
  },
];

/** The call log as a spreadsheet, in the order given. */
export function callLogCsv(calls: readonly ResolvedCall[]): string {
  return toCsv([
    CALL_COLUMNS.map((column) => column.title),
    ...calls.map((call) => CALL_COLUMNS.map((column) => column.cell(call))),
  ]);
}

/** "ringback-northline-call-log-2026-11-26-to-2026-12-25.csv" */
export function exportFileName(
  shop: Pick<Shop, "id">,
  what: string,
  range: DateRange,
  extension: string,
): string {
  const slug = shop.id.replace(/[^a-z0-9]+/gi, "-").toLowerCase();
  return `ringback-${slug}-${what}-${range.from}-to-${range.to}.${extension}`;
}
