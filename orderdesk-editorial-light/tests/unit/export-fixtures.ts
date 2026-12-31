import { BRANCH_BY_ID, DEFAULT_BRAND } from "@/data/company";
import type { Brand, Quote, QuoteEvent, QuoteLine } from "@/lib/types";

/**
 * Filed quotes written out by hand, so what an export prints can be checked
 * against numbers in this file and not against the engine's own.
 */

export const BRAND: Brand = DEFAULT_BRAND;

/** Values that must never reach a customer. Each one is unusual enough to search for. */
export const SECRETS = {
  cost: 7.77713,
  marginPct: 0.41919,
  vendor: "Backdoor Breaker Exchange",
  reason: "Dale owes Mike a favour",
  approvedBy: "Quentin Overlook",
  notice: "Two invoices past ninety days",
  recovered: 31.31,
  category: "motor-control",
} as const;

const cents = (value: number) => Math.round(value * 100) / 100;

export function line(position: number, more: Partial<QuoteLine> = {}): QuoteLine {
  const { qty = 12, unitPrice = 8.28 } = more;
  return {
    position,
    skuId: "SQD-QO120",
    mpn: "QO120",
    brand: "Square D",
    description: "BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO",
    asWritten: "12 ea Q0120",
    qty,
    uom: "EA",
    unitPrice,
    extended: cents(qty * unitPrice),
    cost: SECRETS.cost,
    marginPct: SECRETS.marginPct,
    recovered: 0,
    availability: "In stock, Rockford",
    floorPct: 0.19,
    category: "breakers",
    ...more,
  };
}

/** Adds up a quote from its lines, the way order.ts would. */
export function quoteOf(lines: QuoteLine[], more: Partial<Quote> = {}): Quote {
  const subtotal = cents(lines.reduce((sum, l) => sum + l.extended, 0));
  const freight = subtotal >= 750 ? 0 : 35;
  const { salesTax, taxesDelivery } = BRANCH_BY_ID[more.branch ?? "RFD"];
  const tax = cents((subtotal + (taxesDelivery ? freight : 0)) * salesTax);
  return {
    id: "Q-10432",
    revision: 1,
    rfqId: "RFQ-2041",
    sourceTitle: "parts for tmrw",
    channel: "email",
    receivedAt: "2027-01-12T13:42:00.000Z",
    createdAt: "2027-01-12T13:55:00.000Z",
    validUntil: "2027-02-11T13:55:00.000Z",
    customer: {
      id: "C-1042",
      name: "Dorsey Mechanical",
      address: ["Dorsey Mechanical", "2214 Kilburn Avenue", "Rockford, IL 61101"],
      terms: "Net 30",
      tier: "contract",
    },
    contact: "Mike Dorsey",
    po: "4471",
    job: "Harlem Road school",
    needBy: "2027-01-14",
    rush: false,
    delivery: "delivery",
    branch: "RFD",
    lines,
    notQuoted: [],
    notices: [],
    totals: {
      lines: lines.length,
      subtotal,
      cost: cents(lines.reduce((sum, l) => sum + l.cost * l.qty, 0)),
      marginPct: SECRETS.marginPct,
      freight,
      freightLabel: freight ? "Our truck" : "Our truck, no charge",
      tax,
      total: cents(subtotal + freight + tax),
      recovered: cents(lines.reduce((sum, l) => sum + l.recovered, 0)),
    },
    approval: { by: "Renee Kowalczyk", seconds: 74, touches: 3 },
    events: [{ kind: "approved", at: "2027-01-12T13:55:00.000Z", by: "Renee Kowalczyk" }],
    ...more,
  };
}

/** A working day's order: a substitute, a cross-reference, refrigerant, a special order, a skipped item. */
export const TYPICAL: Quote = quoteOf(
  [
    line(1),
    line(2, {
      skuId: "SQD-QO230",
      mpn: "QO230",
      description: "BREAKER 2P 30A 120/240V 10KAIC PLUG-ON QO",
      qty: 4,
      unitPrice: 19.4,
      extended: 77.6,
      availability: "In stock, ships in 1 day",
    }),
    line(3, {
      skuId: "MAR-12289",
      mpn: "12289",
      brand: "Mars",
      description: "CAPACITOR RUN DUAL 45/5 MFD 440V ROUND",
      qty: 6,
      unitPrice: 14.12,
      extended: 84.72,
      availability: "2 now, 4 in 4 days",
      substitution: {
        kind: "stand-in",
        note: 'In place of Packard PRCFD455A. Same 45/5 mfd in a round can; the 440 V rating covers the 370 V unit. Can is 3/8" taller, so check the strap.',
      },
      recovered: SECRETS.recovered,
      recoveredFrom: "last-paid",
    }),
    line(4, {
      skuId: "BUS-FRN-R-30",
      mpn: "FRN-R-30",
      brand: "Bussmann",
      description: "FUSE CLASS RK5 30A 250V TIME DELAY FUSETRON",
      qty: 10,
      unitPrice: 5.86,
      extended: 58.6,
      substitution: { kind: "cross-reference", note: "In place of Littelfuse FLNR030." },
      exception: { reason: SECRETS.reason, approvedBy: SECRETS.approvedBy },
    }),
    line(5, {
      skuId: "HON-R410A-25",
      mpn: "R410A-25",
      brand: "Chemours",
      description: "REFRIGERANT R-410A 25LB CYLINDER",
      qty: 2,
      uom: "CYL",
      unitPrice: 412.5,
      extended: 825,
      compliance: "epa-608",
    }),
    line(6, {
      skuId: "SPECIAL-L7",
      mpn: "ECB142G-HD-208/230-60",
      brand: "Cutler-Hammer",
      description: 'STARTER COMBINATION 3PH 25HP 208/230V HEAVY DUTY, 3/4" HUB, RED PILOT LIGHT',
      qty: 1,
      unitPrice: 1284.5,
      extended: 1284.5,
      availability: "Special order, 9 days",
      vendor: SECRETS.vendor,
      category: SECRETS.category,
    }),
  ],
  {
    notQuoted: [{ text: "2 bx unicorn clamps 1/2\"", reason: "Not in our catalog, sourcing" }],
    notices: [{ kind: "credit-hold", note: SECRETS.notice }],
  },
);

export const ONE_LINE: Quote = quoteOf([line(1)], { po: null, job: null, needBy: null });

/** Every third line has a second description line, every seventh a note, like real long orders. */
export const longQuote = (count: number, more: Partial<Quote> = {}): Quote =>
  quoteOf(
    Array.from({ length: count }, (_, i) =>
      line(i + 1, {
        mpn: `QO${100 + i}`,
        qty: (i % 9) + 1,
        extended: cents(((i % 9) + 1) * 8.28),
        ...(i % 3 === 0
          ? { description: "CONNECTOR LIQUIDTIGHT STRAIGHT 3/4 INCH MALLEABLE IRON INSULATED THROAT ZINC PLATED" }
          : {}),
        ...(i % 7 === 0
          ? { substitution: { kind: "stand-in" as const, note: "In place of Mars 61005. Same frame, same rating, ships today." } }
          : {}),
      }),
    ),
    more,
  );

/* ------------------------------------------------------------------ */
/* Longer than anyone planned for                                      */
/* ------------------------------------------------------------------ */

export const LONG_BRAND: Brand = {
  ...BRAND,
  name: "Consolidated Upper Mississippi Valley Electrical, Heating & Refrigeration Supply Company, Inc.",
  tagline: "Electrical, HVAC, refrigeration, controls and industrial parts for contractors since 1931",
  address: ["Building 14, Suite 200B, Industrial Park Drive North", "West Kettleridge Heights, WI 53703-4419"],
  phone: "815-555-0140 ext. 22019",
  email: "the.whole.inside.sales.quotations.desk@consolidated-upper-mississippi-valley-supply.example",
};

/** The same quote for a buyer with a long name, a long PO and a long job, and a last line worth millions. */
export function longNames(quote: Quote): Quote {
  const name = "Marrow Creek Community Unit School District No. 14, Department of Buildings, Grounds and Transportation";
  const dear = line(quote.lines.length + 1, { qty: 125_000, unitPrice: 1234.57, uom: "FT" });
  return quoteOf([...quote.lines, dear], {
    customer: {
      ...quote.customer,
      name,
      address: [
        name,
        "Attention: Accounts Payable, Maintenance Annex Building C, Receiving Dock 3 (ring the bell)",
        "22145 South Kettleridge Township Line Road",
        "Marrow Creek, IL 61101-4419",
      ],
    },
    contact: "Bartholomew Featherstonehaugh-Montgomery III",
    po: "MCCUSD14-2027-FACILITIES-HVAC-000471-REV-B",
    job: "Replacement of rooftop units three and four at the Harlem Road elementary school, second phase, including controls",
  });
}

/* ------------------------------------------------------------------ */
/* Quotes on days, for the ledger and the reports                      */
/* ------------------------------------------------------------------ */

/** A Thursday, at noon. */
export const NOW = new Date(2027, 0, 14, 12);

/** A moment in 2027. Month 0 is the December before. */
export const at = (month: number, day: number, hour = 9, minute = 0): string =>
  new Date(2027, month - 1, day, hour, minute).toISOString();

export const event = (kind: QuoteEvent["kind"], when: string, note?: string, by = "Renee Kowalczyk"): QuoteEvent => ({
  kind,
  at: when,
  by,
  note,
});

export const DORSEY = quoteOf([]).customer;
export const KETTLE = { ...DORSEY, id: "C-1088", name: "Kettle Valley Refrigeration", tier: "key" as const };
export const COUNTER = { ...DORSEY, id: null, name: "Counter sale", tier: "counter" as const };

/** A quote approved at a moment, good for thirty more days, with what happened to it since. */
export function filed(id: string, approved: string, more: Partial<Quote> = {}, ...after: QuoteEvent[]): Quote {
  const by = more.approval?.by;
  return quoteOf(more.lines ?? [line(1)], {
    id,
    receivedAt: approved,
    createdAt: approved,
    validUntil: new Date(Date.parse(approved) + 30 * 86_400_000).toISOString(),
    events: [event("approved", approved, undefined, by), ...after],
    ...more,
  });
}
