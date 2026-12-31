import type { Quote, QuoteLine } from "@/lib/types";
import { BREAKER, HARLAN } from "./book";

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

export const at = (minute: number) => new Date(Date.UTC(2027, 0, 12, 15, minute)).toISOString();
let minute = 0;
export const nextMinute = () => minute++;

export type Draft = Omit<Partial<Quote>, "lines"> & { line?: Partial<QuoteLine> };

/** A quote from the browser of someone called Pat, over one line. */
export function draftQuote(id: string, { line, ...more }: Draft = {}): Quote {
  const sold = { ...LINE, ...line };
  sold.extended = Math.round(sold.qty * sold.unitPrice * 100) / 100;
  const cost = sold.qty * sold.cost;
  const approved = at(nextMinute());
  return {
    id,
    revision: 1,
    rfqId: null,
    sourceTitle: `Parts ${id}`,
    channel: "email",
    receivedAt: at(0),
    createdAt: approved,
    validUntil: "2099-01-01T00:00:00.000Z",
    customer: { id: HARLAN.id, name: HARLAN.name, address: HARLAN.address, terms: HARLAN.terms, tier: HARLAN.tier },
    contact: "Nell Harlan",
    po: null,
    job: null,
    needBy: null,
    rush: false,
    delivery: "will-call",
    branch: "RFD",
    lines: [sold],
    notQuoted: [],
    notices: [],
    totals: {
      lines: 1,
      subtotal: sold.extended,
      cost,
      marginPct: (sold.extended - cost) / sold.extended,
      freight: 0,
      freightLabel: "Will call",
      tax: 0,
      total: sold.extended,
      recovered: 0,
    },
    approval: { by: "Pat Doyle", seconds: 30, touches: 1 },
    events: [{ kind: "approved", at: approved, by: "Pat Doyle" }],
    ...more,
  };
}
