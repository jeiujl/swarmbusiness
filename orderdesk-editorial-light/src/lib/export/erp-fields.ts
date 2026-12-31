import { BRANCH_BY_ID } from "@/data/company";
import { TIER_LABEL } from "@/data/categories";
import { orderPo } from "@/lib/export/acceptance";
import { shipToLines } from "@/lib/export/ship-to";
import { roundPrice } from "@/lib/pricing";
import type { AccountFlag, Quote, QuoteLine } from "@/lib/types";

/** Everything about an approved quote that an ERP import can take in, by name. */

/** One row of the file. The freight charge goes in as a row with no line. */
export interface ErpRow {
  quote: Quote;
  line: QuoteLine | null;
}

export type ErpKind = "text" | "date" | "number" | "money" | "price";

export interface ErpField {
  label: string;
  group: "Order" | "Account" | "Line";
  kind: ErpKind;
  /** Money is a number of dollars, a price what one of something costs, dates are ISO strings, null prints nothing. */
  read: (row: ErpRow) => string | number | null;
}

/** Item ID of the freight row. Every ERP here lets a site set up a charge item under this name. */
export const FREIGHT_ITEM = "FREIGHT";

const HOLDS: Record<AccountFlag["kind"], string> = {
  "credit-hold": "Credit hold",
  "po-required": "PO required",
  "ship-complete": "Ship complete",
};

const yesNo = (value: boolean): string => (value ? "Y" : "N");

type Read = ErpField["read"];
const order = (label: string, kind: ErpKind, read: (quote: Quote) => string | number | null): ErpField => ({
  label,
  group: "Order",
  kind,
  read: ({ quote }) => read(quote),
});
const account = (label: string, read: (quote: Quote) => string | null): ErpField => ({
  label,
  group: "Account",
  kind: "text",
  read: ({ quote }) => read(quote),
});
/** A line field, with what the freight row says in its place. */
const line = (
  label: string,
  kind: ErpKind,
  read: (line: QuoteLine) => string | number | null,
  freight: Read = () => null,
): ErpField => ({
  label,
  group: "Line",
  kind,
  read: (row) => (row.line ? read(row.line) : freight(row)),
});

const freightCharge: Read = ({ quote }) => quote.totals.freight;

export const ERP_FIELDS = {
  quoteNumber: order("Quote number", "text", (q) => q.id),
  revision: order("Revision", "number", (q) => q.revision),
  orderDate: order("Date approved", "date", (q) => q.createdAt),
  validUntil: order("Good through", "date", (q) => q.validUntil),
  neededBy: order("Needed by", "date", (q) => q.needBy),
  customerPo: order("Customer PO", "text", orderPo),
  job: order("Job", "text", (q) => q.job),
  contact: order("Contact", "text", (q) => q.contact),
  rush: order("Rush, Y or N", "text", (q) => yesNo(q.rush)),
  shipVia: order("Ship via", "text", (q) => q.totals.freightLabel.split(",")[0]),
  shipTo: order("Ship to address", "text", (q) =>
    q.delivery === "will-call" ? null : shipToLines(q).join(", "),
  ),
  branch: order("Branch code", "text", (q) => q.branch),
  branchName: order("Branch", "text", (q) => BRANCH_BY_ID[q.branch].city),
  terms: order("Terms", "text", (q) => q.customer.terms),
  approvedBy: order("Approved by", "text", (q) => q.approval.by),
  hold: order("Hold, Y or N", "text", (q) => yesNo(q.notices.length > 0)),
  holdReason: order("Hold reason", "text", (q) =>
    q.notices.map((notice) => `${HOLDS[notice.kind]}: ${notice.note}`).join(" ") || null,
  ),
  // Once an order: an import that adds the column up would charge the delivery for every line.
  freight: { ...order("Freight charge", "money", () => null), read: ({ quote, line }) => (line === quote.lines[0] ? quote.totals.freight : null) },
  subtotal: order("Order subtotal", "money", (q) => q.totals.subtotal),
  tax: order("Sales tax", "money", (q) => q.totals.tax),
  total: order("Order total", "money", (q) => q.totals.total),
  request: order("Request subject", "text", (q) => q.sourceTitle),

  accountId: account("Account ID", (q) => q.customer.id),
  accountName: account("Account name", (q) => q.customer.name),
  accountTier: account("Account tier", (q) => TIER_LABEL[q.customer.tier]),

  lineNumber: line("Line number", "number", (l) => l.position, ({ quote }) => quote.lines.length + 1),
  itemId: line("Item ID", "text", (l) => l.skuId, () => FREIGHT_ITEM),
  partNumber: line("Part number", "text", (l) => l.mpn, () => FREIGHT_ITEM),
  maker: line("Maker", "text", (l) => l.brand),
  description: line("Description", "text", (l) => l.description, ({ quote }) =>
    `Freight, ${quote.totals.freightLabel.split(",")[0].toLowerCase()}`,
  ),
  quantity: line("Quantity", "number", (l) => l.qty, () => 1),
  unit: line("Unit", "text", (l) => l.uom, () => "EA"),
  unitPrice: line("Unit price", "price", (l) => l.unitPrice, freightCharge),
  extended: line("Extended price", "money", (l) => l.extended, freightCharge),
  unitCost: line("Unit cost", "price", (l) => roundPrice(l.cost)),
  availability: line("Availability", "text", (l) => l.availability),
  note: line("Substitution note", "text", (l) => l.substitution?.note ?? null),
  asWritten: line("As the customer wrote it", "text", (l) => l.asWritten),
  specialOrder: line("Special order, Y or N", "text", (l) => yesNo(l.vendor != null), () => "N"),
  vendor: line("Special order vendor", "text", (l) => l.vendor ?? null),
  specialCost: line("Special order cost", "price", (l) => (l.vendor ? roundPrice(l.cost) : null)),
  priceApproval: line("Below-floor price approved by", "text", (l) => l.exception?.approvedBy ?? null),
  shippingRule: line("Shipping rule", "text", (l) =>
    l.compliance === "epa-608" ? "EPA 608, ground only" : l.compliance === "hazmat-ground" ? "Ground only" : null,
  ),
} satisfies Record<string, ErpField>;

export type ErpFieldId = keyof typeof ERP_FIELDS;

export const ERP_FIELD_IDS = Object.keys(ERP_FIELDS) as ErpFieldId[];

export const isErpField = (id: string): id is ErpFieldId => id in ERP_FIELDS;
