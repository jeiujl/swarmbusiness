import { sql, type SQL } from "drizzle-orm";
import {
  bigint,
  boolean,
  check,
  date,
  doublePrecision,
  foreignKey,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  primaryKey,
  smallint,
  text,
  timestamp,
  unique,
  uniqueIndex,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";
import type { DetailsChange } from "@/lib/order-details";
import type {
  AccountFlag,
  Attrs,
  BranchId,
  Brand,
  Book,
  CategoryId,
  Channel,
  EngineResult,
  LineDecision,
  MarginRules,
  PriceBasis,
  PriceException,
  Quote,
  QuoteEventKind,
  Role,
  Sku,
  SourceDoc,
  SubstituteGrade,
  Tier,
  Uom,
} from "@/lib/types";
import {
  ATTACHMENT_KINDS,
  BRANCH_IDS,
  CATEGORY_IDS,
  CHANNELS,
  COMPLIANCE,
  DELIVERY_METHODS,
  DELIVERY_STATUSES,
  EVENT_KINDS,
  EXCEPTION_STATUSES,
  FLAG_KINDS,
  GRADES,
  MESSAGE_STATUSES,
  ORDER_STATUSES,
  ORIGINS,
  PACK_UNITS,
  PRICE_BASES,
  ROLES,
  SCOPES,
  SUBSTITUTION_KINDS,
  TIER_IDS,
  UOMS,
  type DeliveryStatus,
  type MessageStatus,
  type OrderStatus,
  type Scope,
} from "@/server/domain";

/**
 * The whole database. Run `npm run db:generate` after a change and commit the
 * SQL it writes to drizzle/.
 *
 * Every table that holds a customer's data starts its key with organization_id,
 * and so does every index a request uses, so a query that forgets to say whose
 * rows it wants is also a slow one. The shapes follow src/lib/types.ts; map.ts
 * translates between the two and nothing else does.
 */

/* ------------------------------------------------------------------ */
/* Column kinds                                                        */
/* ------------------------------------------------------------------ */

/** Dollars. Four decimals, because wire and fittings are bought by the foot and the hundred. */
const money = (name: string) => numeric(name, { precision: 14, scale: 4, mode: "number" });
/** A gross margin as a fraction: 0.2750 */
const fraction = (name: string) => numeric(name, { precision: 5, scale: 4, mode: "number" });
const quantity = (name: string) => numeric(name, { precision: 12, scale: 3, mode: "number" });
/** Milliseconds, the same as a JavaScript date, so nothing is lost on the way through. */
const moment = (name: string) => timestamp(name, { withTimezone: true, precision: 3, mode: "date" });
const now = sql`now()`;

const organizationId = () =>
  text("organization_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" });

/** Check constraints are written into the migration, so the values have to be literals. */
const list = (values: readonly string[]) => sql.raw(values.map((v) => `'${v}'`).join(", "));
const oneOf = (column: AnyPgColumn, values: readonly string[]): SQL =>
  sql`${column} in (${list(values)})`;

/* ------------------------------------------------------------------ */
/* Who                                                                 */
/* ------------------------------------------------------------------ */

/** One distributor. Deleting it deletes everything it owns. */
export const organizations = pgTable(
  "organizations",
  {
    id: text("id").primaryKey(),
    name: text("name").notNull(),
    /** Printed on every quote. */
    brand: jsonb("brand").$type<Brand>().notNull(),
    /** Raised in the same transaction that files a quote, so numbers never collide or skip. */
    nextQuoteNumber: integer("next_quote_number").notNull().default(10432),
    /** Goes up whenever items, accounts or margin rules change. Cached books carry it. */
    deskVersion: integer("desk_version").notNull().default(1),
    createdAt: moment("created_at").notNull().default(now),
  },
  (t) => [check("organizations_quote_number_positive", sql`${t.nextQuoteNumber} > 0`)],
);

/** Addresses that contractors' mail is sent to. Each one belongs to one organization. */
export const inboundAddresses = pgTable(
  "inbound_addresses",
  {
    /** Lower case: "rfq@example.com" */
    address: text("address").primaryKey(),
    organizationId: organizationId(),
    createdAt: moment("created_at").notNull().default(now),
  },
  (t) => [
    index("inbound_addresses_organization_idx").on(t.organizationId),
    check("inbound_addresses_lower_case", sql`${t.address} = lower(${t.address})`),
  ],
);

export const people = pgTable(
  "people",
  {
    organizationId: organizationId(),
    id: text("id").notNull(),
    name: text("name").notNull(),
    role: text("role").$type<Role>().notNull(),
    title: text("title").notNull(),
    branch: text("branch").$type<BranchId>().notNull(),
    createdAt: moment("created_at").notNull().default(now),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    check("people_role", oneOf(t.role, ROLES)),
    check("people_branch", oneOf(t.branch, BRANCH_IDS)),
  ],
);

/** The key itself is shown once and never stored: only its SHA-256 hash is. */
export const apiKeys = pgTable(
  "api_keys",
  {
    id: text("id").primaryKey(),
    organizationId: organizationId(),
    name: text("name").notNull(),
    /** The first characters, so a person can tell keys apart: "od_live_9fKd" */
    prefix: text("prefix").notNull(),
    hash: text("hash").notNull().unique("api_keys_hash_unique"),
    scopes: text("scopes").array().$type<Scope[]>().notNull(),
    /** Set when the key belongs to one person. Everything done with it is theirs. */
    personId: text("person_id"),
    createdBy: text("created_by").notNull(),
    createdAt: moment("created_at").notNull().default(now),
    lastUsedAt: moment("last_used_at"),
    expiresAt: moment("expires_at"),
    revokedAt: moment("revoked_at"),
  },
  (t) => [
    index("api_keys_organization_idx").on(t.organizationId, t.createdAt),
    foreignKey({
      name: "api_keys_person_fk",
      columns: [t.organizationId, t.personId],
      foreignColumns: [people.organizationId, people.id],
    }),
    check("api_keys_hash_length", sql`char_length(${t.hash}) = 64`),
    check(
      "api_keys_scopes",
      sql`cardinality(${t.scopes}) > 0 and ${t.scopes} <@ array[${list(SCOPES)}]::text[]`,
    ),
  ],
);

/* ------------------------------------------------------------------ */
/* Items                                                               */
/* ------------------------------------------------------------------ */

export const items = pgTable(
  "items",
  {
    organizationId: organizationId(),
    /** House item number: "SQD-QO120" */
    id: text("id").notNull(),
    mpn: text("mpn").notNull(),
    brand: text("brand").notNull(),
    description: text("description").notNull(),
    kind: text("kind").notNull(),
    category: text("category").$type<CategoryId>().notNull(),
    attrs: jsonb("attrs").$type<Attrs>().notNull().default({}),
    uom: text("uom").$type<Uom>().notNull(),
    packQty: quantity("pack_qty"),
    packUnit: text("pack_unit").$type<(typeof PACK_UNITS)[number]>(),
    packLabel: text("pack_label"),
    cost: money("cost").notNull(),
    list: money("list").notNull(),
    leadDays: integer("lead_days").notNull(),
    aliases: text("aliases").array().notNull().default(sql`'{}'::text[]`),
    compliance: text("compliance").$type<Sku["compliance"]>(),
    updatedAt: moment("updated_at").notNull().default(now),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    index("items_category_idx").on(t.organizationId, t.category, t.id),
    check("items_category", oneOf(t.category, CATEGORY_IDS)),
    check("items_uom", oneOf(t.uom, UOMS)),
    check("items_compliance", oneOf(t.compliance, COMPLIANCE)),
    // Every price is worked out from the cost, so an item without one cannot be sold.
    check("items_amounts", sql`${t.cost} > 0 and ${t.list} >= 0 and ${t.leadDays} >= 0`),
    check("items_pack_unit", oneOf(t.packUnit, PACK_UNITS)),
    check(
      "items_pack_complete",
      sql`(${t.packQty} is null) = (${t.packUnit} is null) and (${t.packQty} is null) = (${t.packLabel} is null) and coalesce(${t.packQty}, 1) > 0`,
    ),
  ],
);

export const itemStock = pgTable(
  "item_stock",
  {
    organizationId: text("organization_id").notNull(),
    itemId: text("item_id").notNull(),
    branch: text("branch").$type<BranchId>().notNull(),
    onHand: integer("on_hand").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.itemId, t.branch] }),
    foreignKey({
      name: "item_stock_item_fk",
      columns: [t.organizationId, t.itemId],
      foreignColumns: [items.organizationId, items.id],
    }).onDelete("cascade"),
    check("item_stock_branch", oneOf(t.branch, BRANCH_IDS)),
    check("item_stock_on_hand", sql`${t.onHand} >= 0`),
  ],
);

/** Items that can take the place of another. */
export const itemSubstitutes = pgTable(
  "item_substitutes",
  {
    organizationId: text("organization_id").notNull(),
    itemId: text("item_id").notNull(),
    substituteId: text("substitute_id").notNull(),
    grade: text("grade").$type<SubstituteGrade>().notNull(),
    note: text("note").notNull(),
    position: smallint("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.itemId, t.substituteId] }),
    foreignKey({
      name: "item_substitutes_item_fk",
      columns: [t.organizationId, t.itemId],
      foreignColumns: [items.organizationId, items.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "item_substitutes_substitute_fk",
      columns: [t.organizationId, t.substituteId],
      foreignColumns: [items.organizationId, items.id],
    }).onDelete("cascade"),
    index("item_substitutes_substitute_idx").on(t.organizationId, t.substituteId),
    check("item_substitutes_grade", oneOf(t.grade, GRADES)),
    check("item_substitutes_not_itself", sql`${t.itemId} <> ${t.substituteId}`),
  ],
);

/** Other makers' part numbers that an item replaces. */
export const itemCrossReferences = pgTable(
  "item_cross_references",
  {
    organizationId: text("organization_id").notNull(),
    itemId: text("item_id").notNull(),
    position: smallint("position").notNull(),
    brand: text("brand").notNull(),
    mpn: text("mpn").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.itemId, t.position] }),
    foreignKey({
      name: "item_cross_references_item_fk",
      columns: [t.organizationId, t.itemId],
      foreignColumns: [items.organizationId, items.id],
    }).onDelete("cascade"),
  ],
);

/** Target and floor gross margin for one category and tier. */
export const marginRules = pgTable(
  "margin_rules",
  {
    organizationId: organizationId(),
    category: text("category").$type<CategoryId>().notNull(),
    tier: text("tier").$type<Tier>().notNull(),
    target: fraction("target").notNull(),
    floor: fraction("floor").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.category, t.tier] }),
    check("margin_rules_category", oneOf(t.category, CATEGORY_IDS)),
    check("margin_rules_tier", oneOf(t.tier, TIER_IDS)),
    check(
      "margin_rules_range",
      sql`${t.target} >= 0 and ${t.target} < 1 and ${t.floor} >= 0 and ${t.floor} < 1`,
    ),
  ],
);

/* ------------------------------------------------------------------ */
/* Accounts                                                            */
/* ------------------------------------------------------------------ */

export const customers = pgTable(
  "customers",
  {
    organizationId: organizationId(),
    id: text("id").notNull(),
    name: text("name").notNull(),
    trade: text("trade").notNull(),
    tier: text("tier").$type<Tier>().notNull(),
    branch: text("branch").$type<BranchId>().notNull(),
    terms: text("terms").notNull(),
    taxExempt: boolean("tax_exempt").notNull(),
    /** Ship-to, one entry per printed line. */
    address: text("address").array().notNull(),
    updatedAt: moment("updated_at").notNull().default(now),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    check("customers_tier", oneOf(t.tier, TIER_IDS)),
    check("customers_branch", oneOf(t.branch, BRANCH_IDS)),
  ],
);

const customerKey = {
  organizationId: () => text("organization_id").notNull(),
  customerId: () => text("customer_id").notNull(),
};

export const customerContacts = pgTable(
  "customer_contacts",
  {
    organizationId: customerKey.organizationId(),
    customerId: customerKey.customerId(),
    position: smallint("position").notNull(),
    name: text("name").notNull(),
    email: text("email").notNull(),
    phone: text("phone").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.customerId, t.position] }),
    foreignKey({
      name: "customer_contacts_customer_fk",
      columns: [t.organizationId, t.customerId],
      foreignColumns: [customers.organizationId, customers.id],
    }).onDelete("cascade"),
  ],
);

/** Email domains that identify an account. */
export const customerDomains = pgTable(
  "customer_domains",
  {
    organizationId: customerKey.organizationId(),
    customerId: customerKey.customerId(),
    domain: text("domain").notNull(),
    position: smallint("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.customerId, t.domain] }),
    foreignKey({
      name: "customer_domains_customer_fk",
      columns: [t.organizationId, t.customerId],
      foreignColumns: [customers.organizationId, customers.id],
    }).onDelete("cascade"),
    check("customer_domains_lower_case", sql`${t.domain} = lower(${t.domain})`),
  ],
);

/** The last price an account was invoiced at for an item. */
export const customerPrices = pgTable(
  "customer_prices",
  {
    organizationId: customerKey.organizationId(),
    customerId: customerKey.customerId(),
    itemId: text("item_id").notNull(),
    price: money("price").notNull(),
    invoicedOn: date("invoiced_on", { mode: "string" }).notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.customerId, t.itemId] }),
    foreignKey({
      name: "customer_prices_customer_fk",
      columns: [t.organizationId, t.customerId],
      foreignColumns: [customers.organizationId, customers.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "customer_prices_item_fk",
      columns: [t.organizationId, t.itemId],
      foreignColumns: [items.organizationId, items.id],
    }).onDelete("cascade"),
    index("customer_prices_item_idx").on(t.organizationId, t.itemId),
    check("customer_prices_price", sql`${t.price} >= 0`),
  ],
);

/** Things to settle before goods leave: a credit hold, a PO that has to be there. */
export const customerFlags = pgTable(
  "customer_flags",
  {
    organizationId: customerKey.organizationId(),
    customerId: customerKey.customerId(),
    kind: text("kind").$type<AccountFlag["kind"]>().notNull(),
    note: text("note").notNull(),
    position: smallint("position").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.customerId, t.kind] }),
    foreignKey({
      name: "customer_flags_customer_fk",
      columns: [t.organizationId, t.customerId],
      foreignColumns: [customers.organizationId, customers.id],
    }).onDelete("cascade"),
    check("customer_flags_kind", oneOf(t.kind, FLAG_KINDS)),
  ],
);

/* ------------------------------------------------------------------ */
/* Documents and orders                                                */
/* ------------------------------------------------------------------ */

/** A message a contractor sent to one of the inbound addresses. Its text is in documents. */
export const inboundMessages = pgTable(
  "inbound_messages",
  {
    organizationId: organizationId(),
    id: text("id").notNull(),
    /** The mail service's own id. A message delivered to us twice is stored once. */
    providerId: text("provider_id").notNull(),
    fromAddress: text("from_address").notNull(),
    /** Whether the sender's domain vouches for the message. Null when the mail service cannot say. */
    senderVerified: boolean("sender_verified"),
    subject: text("subject").notNull(),
    /** Attachments nobody could read, by name, with the reason. */
    unread: jsonb("unread").$type<{ filename: string; reason: string }[]>().notNull().default([]),
    receivedAt: moment("received_at").notNull(),
    createdAt: moment("created_at").notNull().default(now),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    unique("inbound_messages_provider_unique").on(t.organizationId, t.providerId),
  ],
);

/** What a contractor sent, exactly as it was read. Never changed after it is stored. */
export const documents = pgTable(
  "documents",
  {
    organizationId: organizationId(),
    id: text("id").notNull(),
    origin: text("origin").$type<SourceDoc["origin"]>().notNull(),
    channel: text("channel").$type<Channel>().notNull(),
    title: text("title").notNull(),
    fromName: text("from_name"),
    fromEmail: text("from_email"),
    receivedAt: moment("received_at").notNull(),
    text: text("text").notNull(),
    attachmentName: text("attachment_name"),
    attachmentKind: text("attachment_kind").$type<(typeof ATTACHMENT_KINDS)[number]>(),
    /** The message the attachment came with. */
    attachmentCover: text("attachment_cover"),
    messageId: text("message_id"),
    createdAt: moment("created_at").notNull().default(now),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    index("documents_received_idx").on(t.organizationId, t.receivedAt, t.id),
    index("documents_message_idx").on(t.organizationId, t.messageId),
    foreignKey({
      name: "documents_message_fk",
      columns: [t.organizationId, t.messageId],
      foreignColumns: [inboundMessages.organizationId, inboundMessages.id],
    }),
    check("documents_origin", oneOf(t.origin, ORIGINS)),
    check("documents_channel", oneOf(t.channel, CHANNELS)),
    check("documents_attachment_kind", oneOf(t.attachmentKind, ATTACHMENT_KINDS)),
    check(
      "documents_attachment_complete",
      sql`(${t.attachmentName} is null) = (${t.attachmentKind} is null)`,
    ),
  ],
);

/** The catalog, account and margin rules an order was approved against, cut down to what it used. */
export interface OrderSnapshot {
  book: Book;
  rules: MarginRules;
}

/**
 * The engine's answer to a document and what people decided about it. Prices,
 * stock and totals are not here: they are worked out from these two and the
 * current catalog, or from the snapshot once the order is approved.
 *
 * While an order is open it follows the catalog, so the result is read again
 * when desk_version has moved on. Approving it freezes the last one.
 */
export const orders = pgTable(
  "orders",
  {
    organizationId: organizationId(),
    id: text("id").notNull(),
    documentId: text("document_id").notNull(),
    status: text("status").$type<OrderStatus>().notNull().default("open"),
    customerId: text("customer_id"),
    /** A person picked the account, or said there is none. Otherwise it is the engine's answer. */
    customerChosen: boolean("customer_chosen").notNull().default(false),
    /** With how many lines it was when that is more than one order takes. Then none of them is in it. */
    result: jsonb("result").$type<EngineResult & { tooLong?: number }>().notNull(),
    /** The organization's desk_version the result was read against. */
    deskVersion: integer("desk_version").notNull().default(1),
    /**
     * Each with the words of the customer it is about, because a line can have another number by now:
     * see src/lib/decisions.ts. Price exceptions are left out: they live in price_exceptions.
     */
    decisions: jsonb("decisions").$type<Record<string, Omit<LineDecision, "exception">>>().notNull().default({}),
    /** What a person set about the whole order. The rest is as the customer wrote it. */
    details: jsonb("details").$type<DetailsChange>(),
    snapshot: jsonb("snapshot").$type<OrderSnapshot>(),
    /** Seconds of attention so far, and when the last of it was. */
    seconds: doublePrecision("seconds").notNull().default(0),
    activeAt: moment("active_at"),
    touches: integer("touches").notNull().default(0),
    /** Who took it off the list without a quote, when and why. All three or none. */
    closedBy: text("closed_by"),
    closedAt: moment("closed_at"),
    closedReason: text("closed_reason"),
    createdAt: moment("created_at").notNull().default(now),
    updatedAt: moment("updated_at").notNull().default(now),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    unique("orders_document_unique").on(t.organizationId, t.documentId),
    foreignKey({
      name: "orders_document_fk",
      columns: [t.organizationId, t.documentId],
      foreignColumns: [documents.organizationId, documents.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "orders_customer_fk",
      columns: [t.organizationId, t.customerId],
      foreignColumns: [customers.organizationId, customers.id],
    }),
    index("orders_customer_idx").on(t.organizationId, t.customerId),
    check("orders_status", oneOf(t.status, ORDER_STATUSES)),
    check("orders_approved_is_frozen", sql`(${t.status} = 'approved') = (${t.snapshot} is not null)`),
    check(
      "orders_closed_says_why",
      sql`num_nonnulls(${t.closedBy}, ${t.closedAt}, ${t.closedReason}) = case when ${t.status} = 'closed' then 3 else 0 end`,
    ),
  ],
);

/** A price under the floor, who asked for it and what the manager said. Old answers are kept. */
export const priceExceptions = pgTable(
  "price_exceptions",
  {
    organizationId: organizationId(),
    id: text("id").notNull(),
    orderId: text("order_id").notNull(),
    /** The key its decision has in the order. */
    lineId: text("line_id").notNull(),
    price: money("price").notNull(),
    reason: text("reason").notNull(),
    /** What the line was priced at before, when that needed nobody. */
    was: money("was"),
    askedBy: text("asked_by").notNull(),
    askedAt: moment("asked_at").notNull(),
    status: text("status").$type<PriceException["status"]>().notNull(),
    decidedBy: text("decided_by"),
    decidedAt: moment("decided_at"),
    granted: money("granted"),
    note: text("note"),
    /** What the manager saw. Null while it waits. */
    terms: jsonb("terms").$type<NonNullable<PriceException["terms"]>>(),
    /** Set when a newer ask or another item took its place on the line. */
    supersededAt: moment("superseded_at"),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    foreignKey({
      name: "price_exceptions_order_fk",
      columns: [t.organizationId, t.orderId],
      foreignColumns: [orders.organizationId, orders.id],
    }).onDelete("cascade"),
    uniqueIndex("price_exceptions_current_unique")
      .on(t.organizationId, t.orderId, t.lineId)
      .where(sql`${t.supersededAt} is null`),
    index("price_exceptions_queue_idx")
      .on(t.organizationId, t.status, t.askedAt, t.id)
      .where(sql`${t.supersededAt} is null`),
    check("price_exceptions_status", oneOf(t.status, EXCEPTION_STATUSES)),
    check(
      "price_exceptions_answered",
      sql`(${t.status} = 'waiting') = (${t.decidedAt} is null) and (${t.decidedAt} is null) = (${t.decidedBy} is null)`,
    ),
    check("price_exceptions_price", sql`${t.price} > 0 and coalesce(${t.granted}, 1) > 0`),
  ],
);

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

/** A quote number and where it stands. What was quoted is in quote_revisions. */
export const quotes = pgTable(
  "quotes",
  {
    organizationId: organizationId(),
    /** "Q-10432" */
    id: text("id").notNull(),
    /** Null for quotes approved in a browser and stored afterwards. */
    orderId: text("order_id"),
    /** The revision that counts. */
    revision: integer("revision").notNull(),
    /** What happened to it. Expiry is not stored: it depends on the day you ask. */
    status: text("status").$type<"open" | "sent" | "won" | "lost">().notNull(),
    /** The current revision's approval, for listing newest first. */
    filedAt: moment("filed_at").notNull(),
    validUntil: moment("valid_until").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    unique("quotes_order_unique").on(t.organizationId, t.orderId),
    foreignKey({
      name: "quotes_order_fk",
      columns: [t.organizationId, t.orderId],
      foreignColumns: [orders.organizationId, orders.id],
    }),
    index("quotes_filed_idx").on(t.organizationId, t.filedAt, t.id),
    check("quotes_status", oneOf(t.status, ["open", "sent", "won", "lost"])),
    check("quotes_revision", sql`${t.revision} > 0`),
  ],
);

/**
 * One approved version of a quote, frozen. Item and account details are copied
 * in on purpose: a price change tomorrow must not alter what was quoted today.
 */
export const quoteRevisions = pgTable(
  "quote_revisions",
  {
    organizationId: organizationId(),
    quoteId: text("quote_id").notNull(),
    revision: integer("revision").notNull(),
    formerIds: text("former_ids").array(),
    rfqId: text("rfq_id"),
    sourceTitle: text("source_title").notNull(),
    channel: text("channel").$type<Channel>().notNull(),
    receivedAt: moment("received_at").notNull(),
    createdAt: moment("created_at").notNull(),
    validUntil: moment("valid_until").notNull(),
    customerId: text("customer_id"),
    customerName: text("customer_name").notNull(),
    customerAddress: text("customer_address").array().notNull(),
    customerTerms: text("customer_terms").notNull(),
    customerTier: text("customer_tier").$type<Tier>().notNull(),
    contact: text("contact"),
    po: text("po"),
    job: text("job"),
    needBy: date("need_by", { mode: "string" }),
    rush: boolean("rush").notNull(),
    delivery: text("delivery").$type<Quote["delivery"]>().notNull(),
    shipTo: text("ship_to"),
    branch: text("branch").$type<BranchId>().notNull(),
    notQuoted: jsonb("not_quoted").$type<Quote["notQuoted"]>().notNull(),
    notices: jsonb("notices").$type<Quote["notices"]>().notNull(),
    lineCount: integer("line_count").notNull(),
    subtotal: money("subtotal").notNull(),
    cost: money("cost").notNull(),
    marginPct: doublePrecision("margin_pct").notNull(),
    freight: money("freight").notNull(),
    freightLabel: text("freight_label").notNull(),
    tax: money("tax").notNull(),
    total: money("total").notNull(),
    recovered: money("recovered").notNull(),
    approvedBy: text("approved_by").notNull(),
    handlingSeconds: doublePrecision("handling_seconds").notNull(),
    touches: integer("touches").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.quoteId, t.revision] }),
    foreignKey({
      name: "quote_revisions_quote_fk",
      columns: [t.organizationId, t.quoteId],
      foreignColumns: [quotes.organizationId, quotes.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "quote_revisions_customer_fk",
      columns: [t.organizationId, t.customerId],
      foreignColumns: [customers.organizationId, customers.id],
    }),
    index("quote_revisions_customer_idx").on(t.organizationId, t.customerId),
    check("quote_revisions_channel", oneOf(t.channel, CHANNELS)),
    check("quote_revisions_tier", oneOf(t.customerTier, TIER_IDS)),
    check("quote_revisions_delivery", oneOf(t.delivery, DELIVERY_METHODS)),
    check("quote_revisions_branch", oneOf(t.branch, BRANCH_IDS)),
  ],
);

/** Item numbers here are not foreign keys: a special order has none, and items get discontinued. */
export const quoteLines = pgTable(
  "quote_lines",
  {
    organizationId: organizationId(),
    quoteId: text("quote_id").notNull(),
    revision: integer("revision").notNull(),
    position: integer("position").notNull(),
    itemId: text("item_id").notNull(),
    mpn: text("mpn").notNull(),
    brand: text("brand").notNull(),
    description: text("description").notNull(),
    asWritten: text("as_written").notNull(),
    qty: quantity("qty").notNull(),
    uom: text("uom").$type<Uom>().notNull(),
    unitPrice: money("unit_price").notNull(),
    extended: money("extended").notNull(),
    cost: money("cost").notNull(),
    marginPct: doublePrecision("margin_pct").notNull(),
    recovered: money("recovered").notNull(),
    recoveredFrom: text("recovered_from").$type<PriceBasis>(),
    exceptionReason: text("exception_reason"),
    exceptionApprovedBy: text("exception_approved_by"),
    vendor: text("vendor"),
    /** The floor in force on the day, so a later change of rules does not rewrite history. */
    floorPct: fraction("floor_pct"),
    category: text("category").$type<CategoryId>(),
    availability: text("availability").notNull(),
    substitutionKind: text("substitution_kind").$type<(typeof SUBSTITUTION_KINDS)[number]>(),
    substitutionNote: text("substitution_note"),
    compliance: text("compliance").$type<Sku["compliance"]>(),
    /** The customer's own heading over it. */
    under: text("under"),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.quoteId, t.revision, t.position] }),
    foreignKey({
      name: "quote_lines_revision_fk",
      columns: [t.organizationId, t.quoteId, t.revision],
      foreignColumns: [quoteRevisions.organizationId, quoteRevisions.quoteId, quoteRevisions.revision],
    }).onDelete("cascade"),
    index("quote_lines_item_idx").on(t.organizationId, t.itemId),
    check("quote_lines_uom", oneOf(t.uom, UOMS)),
    check("quote_lines_category", oneOf(t.category, CATEGORY_IDS)),
    check("quote_lines_recovered_from", oneOf(t.recoveredFrom, PRICE_BASES)),
    check("quote_lines_substitution", oneOf(t.substitutionKind, SUBSTITUTION_KINDS)),
    check("quote_lines_compliance", oneOf(t.compliance, COMPLIANCE)),
    check("quote_lines_qty", sql`${t.qty} > 0`),
  ],
);

export const quoteEvents = pgTable(
  "quote_events",
  {
    /** Events are read in the order they were written, which the clock alone cannot promise. */
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    organizationId: organizationId(),
    quoteId: text("quote_id").notNull(),
    kind: text("kind").$type<QuoteEventKind>().notNull(),
    at: moment("at").notNull(),
    by: text("by").notNull(),
    note: text("note"),
    /** Only where it is about an earlier revision than the one that counted then. */
    revision: integer("revision"),
  },
  (t) => [
    foreignKey({
      name: "quote_events_quote_fk",
      columns: [t.organizationId, t.quoteId],
      foreignColumns: [quotes.organizationId, quotes.id],
    }).onDelete("cascade"),
    index("quote_events_quote_idx").on(t.organizationId, t.quoteId, t.id),
    check("quote_events_kind", oneOf(t.kind, EVENT_KINDS)),
  ],
);

/** Quotes sent by email from here. */
export const outboundMessages = pgTable(
  "outbound_messages",
  {
    organizationId: organizationId(),
    id: text("id").notNull(),
    quoteId: text("quote_id").notNull(),
    revision: integer("revision").notNull(),
    status: text("status").$type<MessageStatus>().notNull().default("sending"),
    providerId: text("provider_id"),
    toAddresses: text("to_addresses").array().notNull(),
    subject: text("subject").notNull(),
    /** Of everything the reader gets to see. The same message again is known by it. */
    fingerprint: text("fingerprint"),
    sentBy: text("sent_by").notNull(),
    /** Why it failed, in our words. */
    error: text("error"),
    createdAt: moment("created_at").notNull().default(now),
    sentAt: moment("sent_at"),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    foreignKey({
      name: "outbound_messages_revision_fk",
      columns: [t.organizationId, t.quoteId, t.revision],
      foreignColumns: [quoteRevisions.organizationId, quoteRevisions.quoteId, quoteRevisions.revision],
    }).onDelete("cascade"),
    index("outbound_messages_quote_idx").on(t.organizationId, t.quoteId, t.createdAt),
    check("outbound_messages_status", oneOf(t.status, MESSAGE_STATUSES)),
    check("outbound_messages_sent", sql`(${t.status} = 'sent') = (${t.sentAt} is not null)`),
  ],
);

/** Hand-offs to the ERP. The exact body is kept so that every retry sends the same bytes. */
export const erpDeliveries = pgTable(
  "erp_deliveries",
  {
    organizationId: organizationId(),
    id: text("id").notNull(),
    quoteId: text("quote_id").notNull(),
    revision: integer("revision").notNull(),
    status: text("status").$type<DeliveryStatus>().notNull().default("pending"),
    body: text("body").notNull(),
    releasedBy: text("released_by").notNull(),
    /** Since a person last asked for it. Decides how long to wait. */
    attempts: integer("attempts").notNull().default(0),
    /** Every time it was sent, from the first. */
    sent: integer("sent").notNull().default(0),
    /** When to try again. Moved forward before each try, so two workers never send the same one. */
    nextAttemptAt: moment("next_attempt_at"),
    /** Some try may have reached the ERP without anybody here hearing how it ended. */
    unsettled: boolean("unsettled").notNull().default(false),
    lastStatus: integer("last_status"),
    lastError: text("last_error"),
    /** The order number the ERP answered with, when it gives one. */
    reference: text("reference"),
    createdAt: moment("created_at").notNull().default(now),
    deliveredAt: moment("delivered_at"),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.id] }),
    unique("erp_deliveries_revision_unique").on(t.organizationId, t.quoteId, t.revision),
    foreignKey({
      name: "erp_deliveries_revision_fk",
      columns: [t.organizationId, t.quoteId, t.revision],
      foreignColumns: [quoteRevisions.organizationId, quoteRevisions.quoteId, quoteRevisions.revision],
    }).onDelete("cascade"),
    index("erp_deliveries_due_idx").on(t.nextAttemptAt).where(sql`${t.status} = 'pending'`),
    check("erp_deliveries_status", oneOf(t.status, DELIVERY_STATUSES)),
    check("erp_deliveries_delivered", sql`(${t.status} = 'delivered') = (${t.deliveredAt} is not null)`),
    check("erp_deliveries_due", sql`(${t.status} = 'pending') = (${t.nextAttemptAt} is not null)`),
  ],
);

/* ------------------------------------------------------------------ */
/* Keeping order                                                       */
/* ------------------------------------------------------------------ */

/** Every change, who made it and through which key. Rows are only ever added. */
export const auditLog = pgTable(
  "audit_log",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    organizationId: organizationId(),
    at: moment("at").notNull().default(now),
    /** "order.approved" */
    action: text("action").notNull(),
    /** "order" and "ord_...": what it was done to. */
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    /** A person's name, or the name of the key when nobody was named. */
    by: text("by").notNull(),
    keyId: text("key_id"),
    requestId: text("request_id"),
    /** What changed, without message text or addresses. */
    detail: jsonb("detail").$type<Record<string, unknown>>().notNull().default({}),
  },
  (t) => [
    index("audit_log_recent_idx").on(t.organizationId, t.id),
    index("audit_log_target_idx").on(t.organizationId, t.targetId, t.id),
  ],
);

/** Remembers the answer to a call, so that repeating it does not do the work twice. */
export const idempotencyKeys = pgTable(
  "idempotency_keys",
  {
    organizationId: organizationId(),
    /** The id of the API key that called, and the Idempotency-Key it sent. */
    key: text("key").notNull(),
    /** The person, the method, the path and the SHA-256 of the body, to tell a repeat from a mistake. */
    fingerprint: text("fingerprint").notNull(),
    /** Null while the first call is still running. */
    status: integer("status"),
    /** The JSON as it was sent, so that a repeat gets the very same answer. */
    body: text("body"),
    headers: jsonb("headers").$type<Record<string, string>>(),
    createdAt: moment("created_at").notNull().default(now),
    expiresAt: moment("expires_at").notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.organizationId, t.key] }),
    index("idempotency_keys_expiry_idx").on(t.expiresAt),
  ],
);

/** One row per key or caller: how much of the current minute has been used. */
export const rateLimits = pgTable("rate_limits", {
  bucket: text("bucket").primaryKey(),
  windowStart: moment("window_start").notNull(),
  used: integer("used").notNull(),
});
