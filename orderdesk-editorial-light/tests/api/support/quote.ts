import { chargesOn, goodThrough } from "@/lib/charges";
import type { Quote, QuoteLine } from "@/lib/types";
import { BREAKER, CUSTOMERS, HARLAN } from "./book";

/** Quotes the way a browser sends them. */

const LINE: QuoteLine = {
  position: 1,
  skuId: BREAKER.id,
  mpn: BREAKER.mpn,
  brand: BREAKER.brand,
  description: BREAKER.description,
  asWritten: "10 QO120",
  qty: 10,
  uom: "EA",
  unitPrice: 9,
  extended: 90,
  cost: 6,
  marginPct: 0.3333,
  recovered: 0,
  floorPct: 0.25,
  category: "breakers",
  availability: "In stock, Rockford",
};

/** Last week, so that nothing here is still to come and every quote still stands. */
const START = Math.floor(Date.now() / 60_000) * 60_000 - 7 * 86_400_000;
export const at = (minute: number) => new Date(START + minute * 60_000).toISOString();
let minute = 0;
export const nextMinute = () => minute++;

export type Draft = Omit<Partial<Quote>, "lines"> & { line?: Partial<QuoteLine> };

/** The sums under the lines, the way a browser works them out. */
export function addUp(quote: Quote): Quote {
  const { lines, customer } = quote;
  const subtotal = Math.round(lines.reduce((sum, line) => sum + line.extended, 0) * 100) / 100;
  const cost = lines.reduce((sum, line) => sum + line.cost * line.qty, 0);
  const charges = chargesOn(subtotal, quote, CUSTOMERS.find(({ id }) => id === customer.id) ?? null);
  const total = Math.round((subtotal + charges.freight + charges.tax) * 100) / 100;
  quote.totals = { lines: lines.length, subtotal, cost, marginPct: (subtotal - cost) / subtotal, ...charges, total, recovered: 0 };
  return quote;
}

/** A quote from the browser of someone called Pat, over one line. */
export function draftQuote(id: string, { line, ...more }: Draft = {}): Quote {
  const sold = { ...LINE, ...line };
  sold.extended = Math.round(sold.qty * sold.unitPrice * 100) / 100;
  const approved = at(nextMinute());
  const account = more.customer ? CUSTOMERS.find((customer) => customer.id === more.customer?.id) : HARLAN;
  const quote = {
    id,
    revision: 1,
    rfqId: null,
    sourceTitle: `Parts ${id}`,
    channel: "email",
    receivedAt: at(0),
    createdAt: approved,
    validUntil: goodThrough(new Date(approved)).toISOString(),
    customer: { id: HARLAN.id, name: HARLAN.name, address: HARLAN.address, terms: HARLAN.terms, tier: HARLAN.tier },
    contact: "Nell Harlan",
    po: null,
    job: null,
    needBy: null,
    rush: false,
    delivery: "will-call",
    branch: account?.branch ?? "RFD",
    lines: [sold],
    notQuoted: [],
    notices: [],
    approval: { by: "Pat Doyle", seconds: 30, touches: 1 },
    events: [{ kind: "approved", at: approved, by: "Pat Doyle" }],
    ...more,
  } as Quote;
  return more.totals ? quote : addUp(quote);
}
