import { goodThrough } from "@/lib/charges";
import type { Quote } from "@/lib/types";

/**
 * A useful body for every call that takes one. They are in the OpenAPI document
 * and filled in on the Connections page. They fit the demo catalog, so in a
 * sandbox each of them works as it stands; a test sends every one of them.
 */

/** Three lines that are ready, and one that is out of stock everywhere and has a direct replacement. */
export const REQUEST = {
  subject: "Kilburn Ave, parts for Friday",
  from: { name: "Mike Dorsey", email: "mike@dorseymech.example" },
  text: "Need pricing asap, will call friday am\n\n12 QO120\n6 ea TRCFD455 round caps\n4 ek163s driers\n2 rolls 12 thhn blk stranded\n\nThx, Mike",
};

export const ORDER_CHANGE = { customerId: "C-1057", details: { delivery: "will-call" as const, po: "88341" } };

export const LINE_CHANGE = { qty: 24 };

export const PRICE_ASK = {
  lineId: "L1",
  price: 7.25,
  reason: "Matching a written quote from across town. The rest of the job stays with us.",
};

export const PRICE_ANSWER = { approved: true, granted: 7.4, note: "This job only." };

export const CLOSING = { reason: "Not a request, they only said thank you." };

export const QUOTE_NEWS = { kind: "won" as const, note: "PO 44821" };

export const QUOTE_EMAIL = {
  to: ["mike@dorseymech.example"],
  message: "Mike,\n\nyour quote is attached. The Emerson driers are out everywhere, so it has the Sporlan C-163-S, same fit.",
};

export const RELEASE = { revision: 1 };

export const ITEM_CHANGES = {
  items: [
    { id: "SQD-QO120", cost: 6.35, stock: { RFD: 160 } },
    {
      id: "SQD-QO120AFI",
      mpn: "QO120AFI",
      brand: "Square D",
      description: "BREAKER 1P 20A 120V AFCI PLUG-ON QO",
      category: "breakers" as const,
      uom: "EA" as const,
      cost: 41.8,
      list: 96.5,
      stock: { RFD: 12 },
    },
  ],
};

export const PRICE_FILE = `Part Number,Brand,Description,Your Cost,List
QO120,Square D,BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO,6.35,15.25
QO230,Square D,BREAKER 2P 30A 120/240V 10KAIC PLUG-ON QO,14.80,35.75
`;

export const ACCOUNT_CHANGES = {
  customers: [
    { id: "C-1042", lastPaid: { "SQD-QO120": { price: 8.4, invoicedOn: "2026-12-01" } } },
    {
      id: "C-9001",
      name: "Prairie Refrigeration",
      trade: "Refrigeration contractor",
      tier: "standard" as const,
      branch: "DBQ" as const,
      terms: "Net 30",
      domains: ["prairierefrigeration.example"],
      contacts: [{ name: "Joan Lindqvist", email: "joan@prairierefrigeration.example", phone: "563-555-0147" }],
    },
  ],
};

export const RULE_CHANGES = {
  rules: [
    {
      category: "breakers" as const,
      target: { key: 0.23, contract: 0.27, standard: 0.32, counter: 0.39 },
      floor: { key: 0.17, contract: 0.2, standard: 0.24, counter: 0.29 },
    },
  ],
};

export const NEW_KEY = { name: "ERP nightly sync", scopes: ["read" as const, "write" as const] };

export const PEOPLE = {
  people: [
    { id: "kit", name: "Kit Moreno", role: "rep" as const, title: "Counter sales", branch: "MSN" as const },
  ],
};

export const LETTERHEAD = {
  brand: { tagline: "Electrical, HVAC and industrial parts since 1962", phone: "815-555-0140", accent: "#1f4e79" },
};

/** Yesterday afternoon, counted from when the server started: a quote stands for a month, and this one is there to be sent. */
const onDesk = new Date(new Date().setUTCHours(14, 10, 0, 0) - 86_400_000);
const signedOff = new Date(onDesk.getTime() + 8 * 60_000);

/** What the browser sends when somebody releases or emails a quote that was approved there. */
export const QUOTE: Quote = {
  id: "Q-10487",
  revision: 1,
  rfqId: null,
  sourceTitle: "Breakers for the Main St panel swap",
  channel: "email",
  receivedAt: onDesk.toISOString(),
  createdAt: signedOff.toISOString(),
  validUntil: goodThrough(signedOff).toISOString(),
  customer: {
    id: "C-1042",
    name: "Dorsey Mechanical",
    address: ["Dorsey Mechanical", "2214 Kilburn Avenue", "Rockford, IL 61101"],
    terms: "Net 30",
    tier: "contract",
  },
  contact: "Mike Dorsey",
  po: null,
  job: "Main St panel swap",
  needBy: null,
  rush: false,
  delivery: "will-call",
  branch: "RFD",
  lines: [
    {
      position: 1,
      skuId: "SQD-QO120",
      mpn: "QO120",
      brand: "Square D",
      description: "BREAKER 1P 20A 120/240V 10KAIC PLUG-ON QO",
      asWritten: "12 QO120",
      qty: 12,
      uom: "EA",
      unitPrice: 8.28,
      extended: 99.36,
      cost: 6.12,
      marginPct: 0.2609,
      recovered: 0,
      availability: "In stock, Rockford",
    },
  ],
  notQuoted: [],
  notices: [],
  totals: {
    lines: 1,
    subtotal: 99.36,
    cost: 73.44,
    marginPct: 0.2609,
    freight: 0,
    freightLabel: "Will call",
    tax: 8.69,
    total: 108.05,
    recovered: 0,
  },
  approval: { by: "Renee Kowalczyk", seconds: 95, touches: 2 },
  events: [{ kind: "approved", at: signedOff.toISOString(), by: "Renee Kowalczyk" }],
};
