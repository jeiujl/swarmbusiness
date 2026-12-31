import { BRANCH_IDS, CATEGORY_IDS, TIER_IDS } from "@/server/domain";
import type {
  customerContacts,
  customerDomains,
  customerFlags,
  customerPrices,
  customers,
  documents,
  itemCrossReferences,
  items,
  itemStock,
  itemSubstitutes,
  marginRules,
  people,
  priceExceptions,
  quoteEvents,
  quoteLines,
  quoteRevisions,
} from "@/server/db/schema";
import { daysBetween, isoDay } from "@/lib/format";
import type {
  BranchId,
  Customer,
  MarginRule,
  MarginRules,
  Person,
  PriceException,
  Quote,
  QuoteEvent,
  QuoteLine,
  Sku,
  SourceDoc,
  Tier,
} from "@/lib/types";

/**
 * The shapes in types.ts as rows, and rows as those shapes. Nothing else in the
 * server knows both. tests/api/map.test.ts sends every field there and back.
 */

/* ------------------------------------------------------------------ */
/* Small differences between the two sides                             */
/* ------------------------------------------------------------------ */

type Present<T> = { [K in keyof T]?: NonNullable<T[K]> };

/** types.ts leaves out what is not there; a column has to hold null. */
function present<T extends object>(fields: T): Present<T> {
  return Object.fromEntries(
    Object.entries(fields).filter(([, value]) => value !== null && value !== undefined),
  ) as Present<T>;
}

/**
 * Rounded here rather than by the database, so that what goes in is exactly
 * what comes out, and two copies of a quote can be compared.
 */
const toPlaces = (places: number) => {
  const scale = 10 ** places;
  return (value: number) => Math.round((value + Number.EPSILON) * scale) / scale;
};
const dollars = toPlaces(4);
const share = toPlaces(4);
const units = toPlaces(3);

const iso = (value: Date) => value.toISOString();

const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

export type ItemRow = typeof items.$inferSelect;
export type StockRow = typeof itemStock.$inferSelect;
export type SubstituteRow = typeof itemSubstitutes.$inferSelect;
export type CrossReferenceRow = typeof itemCrossReferences.$inferSelect;

export function itemToRows(organizationId: string, sku: Sku) {
  return {
    item: {
      organizationId,
      id: sku.id,
      mpn: sku.mpn,
      brand: sku.brand,
      description: sku.description,
      kind: sku.kind,
      category: sku.category,
      attrs: sku.attrs,
      uom: sku.uom,
      packQty: sku.pack ? units(sku.pack.qty) : null,
      packUnit: sku.pack?.unit ?? null,
      packLabel: sku.pack?.label ?? null,
      cost: dollars(sku.cost),
      list: dollars(sku.list),
      leadDays: sku.leadDays,
      aliases: sku.aliases,
      compliance: sku.compliance ?? null,
    } satisfies typeof items.$inferInsert,
    stock: BRANCH_IDS.map(
      (branch): StockRow => ({ organizationId, itemId: sku.id, branch, onHand: sku.stock[branch] ?? 0 }),
    ),
    substitutes: sku.subs.map(
      (sub, position): SubstituteRow => ({
        organizationId,
        itemId: sku.id,
        substituteId: sub.skuId,
        grade: sub.grade,
        note: sub.note,
        position,
      }),
    ),
    crossReferences: sku.replaces.map(
      ({ brand, mpn }, position): CrossReferenceRow => ({
        organizationId,
        itemId: sku.id,
        position,
        brand,
        mpn,
      }),
    ),
  };
}

export function itemFromRows(
  row: ItemRow,
  stock: StockRow[],
  substitutes: SubstituteRow[],
  crossReferences: CrossReferenceRow[],
): Sku {
  const onHand = Object.fromEntries(BRANCH_IDS.map((id) => [id, 0])) as Record<BranchId, number>;
  for (const { branch, onHand: count } of stock) onHand[branch] = count;
  return {
    id: row.id,
    mpn: row.mpn,
    brand: row.brand,
    description: row.description,
    kind: row.kind,
    category: row.category,
    attrs: row.attrs,
    uom: row.uom,
    ...present({
      pack:
        row.packQty !== null && row.packUnit !== null && row.packLabel !== null
          ? { qty: row.packQty, unit: row.packUnit, label: row.packLabel }
          : null,
    }),
    cost: row.cost,
    list: row.list,
    stock: onHand,
    leadDays: row.leadDays,
    aliases: row.aliases,
    subs: [...substitutes]
      .sort(byPosition)
      .map(({ substituteId, grade, note }) => ({ skuId: substituteId, grade, note })),
    replaces: [...crossReferences].sort(byPosition).map(({ brand, mpn }) => ({ brand, mpn })),
    ...present({ compliance: row.compliance }),
  };
}

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

export type CustomerRow = typeof customers.$inferSelect;
export type ContactRow = typeof customerContacts.$inferSelect;
export type DomainRow = typeof customerDomains.$inferSelect;
export type PriceRow = typeof customerPrices.$inferSelect;
export type FlagRow = typeof customerFlags.$inferSelect;

/** The day that was so many days before another, as yyyy-mm-dd. */
function dayBefore(today: Date, days: number): string {
  const day = new Date(today.getFullYear(), today.getMonth(), today.getDate() - days);
  return isoDay(day);
}

/** Prices are kept with the date they were invoiced, so "12 days ago" stays true tomorrow. */
export function customerToRows(organizationId: string, customer: Customer, today: Date) {
  const customerId = customer.id;
  return {
    customer: {
      organizationId,
      id: customer.id,
      name: customer.name,
      trade: customer.trade,
      tier: customer.tier,
      branch: customer.branch,
      terms: customer.terms,
      taxExempt: customer.taxExempt,
      address: customer.address,
    } satisfies typeof customers.$inferInsert,
    contacts: customer.contacts.map(
      ({ name, email, phone }, position): ContactRow => ({
        organizationId,
        customerId,
        position,
        name,
        email,
        phone,
      }),
    ),
    domains: customer.domains.map(
      (domain, position): DomainRow => ({
        organizationId,
        customerId,
        domain: domain.toLowerCase(),
        position,
      }),
    ),
    prices: Object.entries(customer.lastPaid).map(
      ([itemId, { price, daysAgo }]): PriceRow => ({
        organizationId,
        customerId,
        itemId,
        price: dollars(price),
        invoicedOn: dayBefore(today, daysAgo),
      }),
    ),
    flags: (customer.flags ?? []).map(
      ({ kind, note }, position): FlagRow => ({ organizationId, customerId, kind, note, position }),
    ),
  };
}

export function customerFromRows(
  row: CustomerRow,
  contacts: ContactRow[],
  domains: DomainRow[],
  prices: PriceRow[],
  flags: FlagRow[],
  today: Date,
): Customer {
  return {
    id: row.id,
    name: row.name,
    trade: row.trade,
    tier: row.tier,
    contacts: [...contacts]
      .sort(byPosition)
      .map(({ name, email, phone }) => ({ name, email, phone })),
    domains: [...domains].sort(byPosition).map(({ domain }) => domain),
    branch: row.branch,
    terms: row.terms,
    taxExempt: row.taxExempt,
    address: row.address,
    lastPaid: Object.fromEntries(
      prices.map(({ itemId, price, invoicedOn }) => [
        itemId,
        { price, daysAgo: Math.max(0, daysBetween(invoicedOn, today)) },
      ]),
    ),
    ...present({
      flags: flags.length
        ? [...flags].sort(byPosition).map(({ kind, note }) => ({ kind, note }))
        : null,
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Margin rules and people                                             */
/* ------------------------------------------------------------------ */

export type RuleRow = typeof marginRules.$inferSelect;

export const rulesToRows = (organizationId: string, rules: MarginRule[]): RuleRow[] =>
  rules.flatMap(({ category, target, floor }) =>
    TIER_IDS.map((tier) => ({
      organizationId,
      category,
      tier,
      target: share(target[tier]),
      floor: share(floor[tier]),
    })),
  );

/** A category without rows of its own follows the defaults it is given. */
export function rulesFromRows(rows: RuleRow[], defaults: MarginRules): MarginRules {
  const byTier = (category: string, field: "target" | "floor", fallback: Record<Tier, number>) => {
    const own = rows.filter((r) => r.category === category);
    return Object.fromEntries(
      TIER_IDS.map((tier) => [tier, own.find((r) => r.tier === tier)?.[field] ?? fallback[tier]]),
    ) as Record<Tier, number>;
  };
  return Object.fromEntries(
    CATEGORY_IDS.map((category) => [
      category,
      {
        category,
        target: byTier(category, "target", defaults[category].target),
        floor: byTier(category, "floor", defaults[category].floor),
      },
    ]),
  ) as MarginRules;
}

export const personToRow = (organizationId: string, person: Person) =>
  ({ organizationId, ...person }) satisfies typeof people.$inferInsert;

export const personFromRow = ({ id, name, role, title, branch }: typeof people.$inferSelect): Person => ({
  id,
  name,
  role,
  title,
  branch,
});

/* ------------------------------------------------------------------ */
/* Documents and price exceptions                                      */
/* ------------------------------------------------------------------ */

export type DocumentRow = typeof documents.$inferSelect;

export const documentToRow = (organizationId: string, doc: SourceDoc, messageId: string | null = null) =>
  ({
    organizationId,
    id: doc.id,
    origin: doc.origin,
    channel: doc.channel,
    title: doc.title,
    fromName: doc.from?.name ?? null,
    fromEmail: doc.from?.email ?? null,
    receivedAt: new Date(doc.receivedAt),
    text: doc.text,
    attachmentName: doc.attachment?.filename ?? null,
    attachmentKind: doc.attachment?.kind ?? null,
    attachmentCover: doc.attachment?.cover ?? null,
    messageId,
  }) satisfies typeof documents.$inferInsert;

export const documentFromRow = (row: DocumentRow): SourceDoc => ({
  id: row.id,
  origin: row.origin,
  channel: row.channel,
  title: row.title,
  from: row.fromName === null ? null : { name: row.fromName, ...present({ email: row.fromEmail }) },
  receivedAt: iso(row.receivedAt),
  text: row.text,
  ...present({
    attachment:
      row.attachmentName !== null && row.attachmentKind !== null
        ? {
            filename: row.attachmentName,
            kind: row.attachmentKind,
            ...present({ cover: row.attachmentCover }),
          }
        : null,
  }),
});

export type ExceptionRow = typeof priceExceptions.$inferSelect;

export const exceptionToRow = (
  organizationId: string,
  id: string,
  orderId: string,
  lineId: string,
  exception: PriceException,
): ExceptionRow => ({
  organizationId,
  id,
  orderId,
  lineId,
  price: dollars(exception.price),
  reason: exception.reason,
  was: exception.was === undefined ? null : dollars(exception.was),
  askedBy: exception.askedBy,
  askedAt: new Date(exception.askedAt),
  status: exception.status,
  decidedBy: exception.decidedBy ?? null,
  decidedAt: exception.decidedAt ? new Date(exception.decidedAt) : null,
  granted: exception.granted === undefined ? null : dollars(exception.granted),
  note: exception.note ?? null,
  terms: exception.terms ?? null,
  supersededAt: null,
});

export const exceptionFromRow = (row: ExceptionRow): PriceException => ({
  price: row.price,
  reason: row.reason,
  askedBy: row.askedBy,
  askedAt: iso(row.askedAt),
  status: row.status,
  ...present({
    was: row.was,
    decidedBy: row.decidedBy,
    decidedAt: row.decidedAt && iso(row.decidedAt),
    granted: row.granted,
    note: row.note,
    terms: row.terms,
  }),
});

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

export type RevisionRow = typeof quoteRevisions.$inferSelect;
export type QuoteLineRow = typeof quoteLines.$inferSelect;
export type EventRow = typeof quoteEvents.$inferSelect;

const lineToRow = (
  key: Pick<QuoteLineRow, "organizationId" | "quoteId" | "revision">,
  line: QuoteLine,
): QuoteLineRow => ({
  ...key,
  position: line.position,
  itemId: line.skuId,
  mpn: line.mpn,
  brand: line.brand,
  description: line.description,
  asWritten: line.asWritten,
  qty: units(line.qty),
  uom: line.uom,
  unitPrice: dollars(line.unitPrice),
  extended: dollars(line.extended),
  cost: dollars(line.cost),
  marginPct: line.marginPct,
  recovered: dollars(line.recovered),
  recoveredFrom: line.recoveredFrom ?? null,
  exceptionReason: line.exception?.reason ?? null,
  exceptionApprovedBy: line.exception?.approvedBy ?? null,
  vendor: line.vendor ?? null,
  floorPct: line.floorPct === undefined ? null : share(line.floorPct),
  category: line.category ?? null,
  availability: line.availability,
  substitutionKind: line.substitution?.kind ?? null,
  substitutionNote: line.substitution?.note ?? null,
  compliance: line.compliance ?? null,
  under: line.under ?? null,
});

const lineFromRow = (row: QuoteLineRow): QuoteLine => ({
  position: row.position,
  skuId: row.itemId,
  mpn: row.mpn,
  brand: row.brand,
  description: row.description,
  asWritten: row.asWritten,
  qty: row.qty,
  uom: row.uom,
  unitPrice: row.unitPrice,
  extended: row.extended,
  cost: row.cost,
  marginPct: row.marginPct,
  recovered: row.recovered,
  availability: row.availability,
  ...present({
    recoveredFrom: row.recoveredFrom,
    exception:
      row.exceptionReason !== null && row.exceptionApprovedBy !== null
        ? { reason: row.exceptionReason, approvedBy: row.exceptionApprovedBy }
        : null,
    vendor: row.vendor,
    floorPct: row.floorPct,
    category: row.category,
    substitution:
      row.substitutionKind !== null && row.substitutionNote !== null
        ? { kind: row.substitutionKind, note: row.substitutionNote }
        : null,
    compliance: row.compliance,
    under: row.under,
  }),
});

export const eventToRow = (organizationId: string, quoteId: string, event: QuoteEvent) =>
  ({
    organizationId,
    quoteId,
    kind: event.kind,
    at: new Date(event.at),
    by: event.by,
    note: event.note ?? null,
    revision: event.revision ?? null,
  }) satisfies typeof quoteEvents.$inferInsert;

export const eventFromRow = (row: EventRow): QuoteEvent => ({
  kind: row.kind,
  at: iso(row.at),
  by: row.by,
  ...present({ note: row.note, revision: row.revision }),
});

export function quoteToRows(organizationId: string, quote: Quote) {
  const key = { organizationId, quoteId: quote.id, revision: quote.revision };
  const revision: RevisionRow = {
    ...key,
    formerIds: quote.formerIds ?? null,
    rfqId: quote.rfqId,
    sourceTitle: quote.sourceTitle,
    channel: quote.channel,
    receivedAt: new Date(quote.receivedAt),
    createdAt: new Date(quote.createdAt),
    validUntil: new Date(quote.validUntil),
    customerId: quote.customer.id,
    customerName: quote.customer.name,
    customerAddress: quote.customer.address,
    customerTerms: quote.customer.terms,
    customerTier: quote.customer.tier,
    contact: quote.contact,
    po: quote.po,
    job: quote.job,
    needBy: quote.needBy,
    rush: quote.rush,
    delivery: quote.delivery,
    shipTo: quote.shipTo ?? null,
    branch: quote.branch,
    notQuoted: quote.notQuoted,
    notices: quote.notices,
    lineCount: quote.totals.lines,
    subtotal: dollars(quote.totals.subtotal),
    cost: dollars(quote.totals.cost),
    marginPct: quote.totals.marginPct,
    freight: dollars(quote.totals.freight),
    freightLabel: quote.totals.freightLabel,
    tax: dollars(quote.totals.tax),
    total: dollars(quote.totals.total),
    recovered: dollars(quote.totals.recovered),
    approvedBy: quote.approval.by,
    handlingSeconds: quote.approval.seconds,
    touches: quote.approval.touches,
  };
  return {
    revision,
    lines: quote.lines.map((line) => lineToRow(key, line)),
    events: quote.events.map((event) => eventToRow(organizationId, quote.id, event)),
  };
}

/** The lines and events have to be the ones of this quote; their order does not matter. */
export const quoteFromRows = (
  row: RevisionRow,
  lines: QuoteLineRow[],
  events: EventRow[],
): Quote => ({
  id: row.quoteId,
  ...present({ formerIds: row.formerIds }),
  revision: row.revision,
  rfqId: row.rfqId,
  sourceTitle: row.sourceTitle,
  channel: row.channel,
  receivedAt: iso(row.receivedAt),
  createdAt: iso(row.createdAt),
  validUntil: iso(row.validUntil),
  customer: {
    id: row.customerId,
    name: row.customerName,
    address: row.customerAddress,
    terms: row.customerTerms,
    tier: row.customerTier,
  },
  contact: row.contact,
  po: row.po,
  job: row.job,
  needBy: row.needBy,
  rush: row.rush,
  delivery: row.delivery,
  ...present({ shipTo: row.shipTo }),
  branch: row.branch,
  lines: [...lines].sort(byPosition).map(lineFromRow),
  notQuoted: row.notQuoted,
  notices: row.notices,
  totals: {
    lines: row.lineCount,
    subtotal: row.subtotal,
    cost: row.cost,
    marginPct: row.marginPct,
    freight: row.freight,
    freightLabel: row.freightLabel,
    tax: row.tax,
    total: row.total,
    recovered: row.recovered,
  },
  approval: { by: row.approvedBy, seconds: row.handlingSeconds, touches: row.touches },
  events: [...events].sort((a, b) => a.id - b.id).map(eventFromRow),
});
