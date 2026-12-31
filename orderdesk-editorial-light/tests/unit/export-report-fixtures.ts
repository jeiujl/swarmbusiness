import type { Report, Table } from "@/lib/export/report-model";
import {
  REPORT_DEFAULTS,
  type AskRecord,
  type Records,
  type ReportFilters,
  type RequestRecord,
} from "@/lib/export/report-records";
import { buildReport } from "@/lib/export/reports";
import { at, DORSEY, NOW } from "./export-fixtures";

/** Records for reports, written out by hand, and ways to read what comes out. */

export const RENEE = "Renee Kowalczyk";
export const TOMAS = { by: "Tomas Reyes", seconds: 90, touches: 2 };

export const request = (id: string, receivedAt: string, more: Partial<RequestRecord> = {}): RequestRecord => ({
  id,
  title: "parts for tmrw",
  receivedAt,
  rep: RENEE,
  branch: "RFD",
  account: { id: DORSEY.id, name: DORSEY.name },
  standing: "quoted",
  ...more,
});

export const ask = (id: string, more: Partial<Omit<AskRecord, "exception">> & { exception?: Partial<AskRecord["exception"]> } = {}): AskRecord => {
  const { exception, ...rest } = more;
  return {
    id,
    quoteId: null,
    account: { id: DORSEY.id, name: DORSEY.name },
    branch: "RFD",
    mpn: "QO230",
    description: "BREAKER 2P 30A",
    category: "breakers",
    qty: 4,
    uom: "EA",
    floorPrice: 12.35,
    exception: { price: 11.5, reason: "Matching a written price", askedBy: RENEE, askedAt: at(1, 12, 9), status: "waiting", ...exception },
    ...rest,
  };
};

export const recordsOf = (more: Partial<Records>): Records => ({ quotes: [], earlier: {}, requests: [], asks: [], accounts: [], ...more });
export const reportOf = (records: Partial<Records>, filters: Partial<ReportFilters> = {}): Report =>
  buildReport(recordsOf(records), { ...REPORT_DEFAULTS, ...filters }, NOW, RENEE);

/** A table by the name its CSV has. */
export const tableIn = ({ sections }: Report, name: string): Table => {
  const found = sections.find(({ table: one }) => one.name === name);
  if (!found) throw new Error(`No table "${name}" among ${sections.map(({ table: one }) => one.name).join(", ")}`);
  return found.table;
};
/** As it reads on paper, with the second line of a cell after a slash. */
export const texts = ({ rows }: Table) => rows.map((row) => row.map(({ text, under }) => (under ? `${text} / ${under}` : text)));
export const figure = ({ figures }: Report, label: string) => figures.find((one) => one.label === label);
/** What a spreadsheet gets, in whole cents. */
export const cents = (raw: unknown) => Math.round(Number(raw) * 100);
