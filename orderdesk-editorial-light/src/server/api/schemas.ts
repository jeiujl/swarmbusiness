import { z } from "zod";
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
  QUOTE_STATUSES,
  REMARK_TOPICS,
  ROLES,
  SCOPES,
  SUBSTITUTION_KINDS,
  TIER_IDS,
  UOMS,
} from "@/server/domain";
import { MOST_LINES } from "@/lib/too-long";
import type * as T from "@/lib/types";
import { CONNECTIONS } from "@/server/env";

/**
 * The shapes in types.ts, as something that can check a request and describe
 * itself in the OpenAPI document. Agree<...> at the end of this file makes the
 * compiler complain when the two stop matching.
 */

/* ------------------------------------------------------------------ */
/* Text and numbers as they come in                                    */
/* ------------------------------------------------------------------ */

/** Postgres keeps neither NUL characters nor half of a surrogate pair, and nobody means to send them. */
export const storable = (text: string): string =>
  text
    .replaceAll("\u0000", "")
    .replace(/[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g, "\uFFFD");

/** Text from elsewhere on one line, for a subject or a title. */
export const oneLine = (text: string): string => text.replace(/[\p{Cc}\s]+/gu, " ").trim();

/** One line that a person typed. */
export const line = (max: number, min = 1) =>
  z
    .string()
    .trim()
    .min(min, min === 1 ? "Cannot be empty" : undefined)
    .max(max)
    .regex(/^[^\p{Cc}\p{Cs}]*$/u, "Has to be a single line of plain text");

/** Several lines. Layout is kept, because it means something in a request. */
export const block = (max: number) => z.string().max(max).transform(storable);

export const id = z
  .string()
  .min(1)
  .max(120)
  .regex(/^[^\p{Cc}\p{Cs}]+$/u, "Is not an id");

const Email = z.email("Is not an email address").max(254);

const Amount = z.number().min(0).max(100_000_000);
const Share = z.number();
export const Moment = z.iso.datetime({ offset: true }).meta({
  description: "ISO 8601 with a time zone: 2027-01-12T07:42:00-06:00",
});
export const Day = z.iso.date();
const Count = z.number().int().min(0);

/* ------------------------------------------------------------------ */
/* Catalog, accounts and margin rules                                  */
/* ------------------------------------------------------------------ */

export const Category = z.enum(CATEGORY_IDS).meta({ id: "Category" });
export const Branch = z.enum(BRANCH_IDS).meta({
  id: "Branch",
  description: "RFD is Rockford, MSN is Madison and DBQ is Dubuque.",
});
export const Tier = z.enum(TIER_IDS).meta({ id: "Tier", description: "How good a price an account gets." });
const UnitOfMeasure = z.enum(UOMS).meta({ id: "UnitOfMeasure", description: "The unit an item is sold in." });
const Compliance = z.enum(COMPLIANCE);

const Attributes = z
  .strictObject({
    amps: z.number(),
    poles: z.number(),
    volts: z.string(),
    coil: z.string(),
    mfd: z.string(),
    hp: z.string(),
    rpm: z.number(),
    phase: z.literal([1, 3]),
    awg: z.string(),
    cable: z.string(),
    stranding: z.enum(["solid", "stranded"]),
    size: z.string(),
    dims: z.string(),
    lengthFt: z.number(),
    color: z.string(),
    material: z.string(),
    merv: z.number(),
    refrigerant: z.string(),
    weightLb: z.number(),
    family: z.string(),
    shape: z.enum(["round", "oval"]),
    gang: z.number(),
    code: z.string(),
  })
  .partial()
  .meta({
    id: "Attributes",
    description: 'What the item is, in a form the engine can compare. No units or quote marks: "3/4", not 3/4".',
  });

const CrossReference = z
  .strictObject({ brand: line(80), mpn: line(80) })
  .meta({ id: "CrossReference", description: "Another maker's part number." });

const SubstituteLink = z
  .strictObject({ skuId: id, grade: z.enum(GRADES), note: line(300) })
  .meta({ id: "SubstituteLink", description: "Another item of yours that will do the same job." });

const SubstituteOffer = z
  .strictObject({
    skuId: id,
    grade: z.enum(GRADES),
    note: z.string(),
    reason: z.string(),
    blocked: z.boolean(),
  })
  .meta({ id: "SubstituteOffer", description: "What to offer instead of an item that is short or late. blocked: they want no substitutes" });

export const Item = z
  .strictObject({
    id: line(60).meta({ description: "Your own item number" }),
    mpn: line(80).meta({ description: "The maker's part number, exactly as printed" }),
    brand: line(80),
    description: line(300),
    kind: line(80).meta({ description: 'What it is, in lower case: "breaker", "ball valve"' }),
    category: Category,
    attrs: Attributes,
    uom: UnitOfMeasure,
    pack: z
      .strictObject({ qty: z.number().positive(), unit: z.enum(PACK_UNITS), label: line(60) })
      .optional()
      .meta({ description: "What one selling unit holds, when people order by the contents" }),
    cost: Amount.positive().meta({ description: "Landed cost per selling unit, in dollars" }),
    list: Amount.meta({ description: "List price per selling unit, in dollars" }),
    stock: z.strictObject(
      Object.fromEntries(BRANCH_IDS.map((b) => [b, Count])) as Record<T.BranchId, typeof Count>,
    ),
    leadDays: Count.max(3650).meta({ description: "Days from the vendor when every branch is out" }),
    aliases: z.array(line(120)).max(100).meta({ description: "Other names people use for it" }),
    subs: z.array(SubstituteLink).max(50),
    replaces: z.array(CrossReference).max(200),
    compliance: Compliance.optional(),
  })
  .meta({ id: "Item" });

const Contact = z.strictObject({ name: line(120), email: Email, phone: line(40, 0) });

const AccountFlag = z
  .strictObject({ kind: z.enum(FLAG_KINDS), note: line(300) })
  .meta({ id: "AccountFlag", description: "Something to settle before goods leave. It never blocks a quote." });

const LastPaid = z.strictObject({ price: Amount, daysAgo: Count.max(36_500) });

export const Account = z
  .strictObject({
    id: line(60).meta({ description: "Your own account number" }),
    name: line(160),
    trade: line(80),
    tier: Tier,
    contacts: z.array(Contact).max(200),
    domains: z
      .array(
        line(253)
          .toLowerCase()
          .regex(/^[a-z0-9-]+(\.[a-z0-9-]+)+$/, "Is not a domain name"),
      )
      .max(50)
      .meta({ description: "Email domains that identify the account" }),
    branch: Branch,
    terms: line(80),
    taxExempt: z.boolean(),
    address: z.array(line(120)).max(6).meta({ description: "One entry per printed line" }),
    lastPaid: z
      .record(id, LastPaid)
      .meta({ description: "The last price each item was invoiced at, by item id" }),
    flags: z.array(AccountFlag).max(FLAG_KINDS.length).optional(),
  })
  .meta({ id: "Account" });

/* What a call sends to change them. Whatever it leaves out stays as it is. */

const { id: itemId, pack, compliance, stock, ...itemFields } = Item.shape;
export const ItemChange = z
  .strictObject({
    id: itemId,
    ...z.strictObject(itemFields).partial().shape,
    stock: stock.partial().optional().meta({ description: "Only the branches you name are changed" }),
    pack: pack.unwrap().nullish(),
    compliance: compliance.unwrap().nullish(),
  })
  .meta({
    id: "ItemChange",
    description:
      "An item to add, or what is different about one you have. Lists such as aliases replace the old list. A new item needs mpn, brand, description, category, uom and cost.",
  });
export type ItemChange = z.output<typeof ItemChange>;

const { id: accountId, lastPaid, ...accountFields } = Account.shape;
export const AccountChange = z
  .strictObject({
    id: accountId,
    ...z.strictObject(accountFields).partial().shape,
    lastPaid: z
      .record(
        lastPaid.keyType,
        z.union([LastPaid, z.strictObject({ price: Amount, invoicedOn: Day })]).nullable(),
      )
      .optional()
      .meta({ description: "Added to the prices on file, by item id. null forgets one." }),
  })
  .meta({
    id: "AccountChange",
    description:
      "An account to add, or what is different about one you have. Lists such as contacts replace the old list. A new account needs name, tier, branch and terms.",
  });
export type AccountChange = z.output<typeof AccountChange>;

export const ItemsReceipt = z
  .strictObject({
    dryRun: z.boolean().meta({ description: "true when nothing was changed" }),
    added: Count,
    changed: Count,
    unchanged: Count,
    leftOut: Count.meta({ description: "Rows of a price file with a problem" }),
    columns: z
      .array(z.strictObject({ field: z.string(), heading: z.string() }))
      .meta({ description: "Which column of a price file was taken for what" }),
    rows: z
      .array(
        z.strictObject({
          row: Count.meta({ description: "As a spreadsheet numbers it" }),
          part: z.string(),
          itemId: z.string().nullable(),
          outcome: z.enum(["added", "changed", "left-out"]),
          costBefore: z.number().nullable(),
          costAfter: z.number().nullable(),
          notes: z.array(z.string()),
        }),
      )
      .meta({ description: "The rows of a price file that change something or have a problem, up to 1,000" }),
  })
  .meta({ id: "ItemsReceipt" });
export type ItemsReceipt = z.output<typeof ItemsReceipt>;

const Margins = z.strictObject(
  Object.fromEntries(TIER_IDS.map((t) => [t, z.number().min(0).max(0.9)])) as Record<
    T.Tier,
    z.ZodNumber
  >,
);

export const MarginRule = z
  .strictObject({
    category: Category,
    target: Margins.meta({ description: "The gross margin to aim for, as a fraction: 0.28" }),
    floor: Margins.meta({ description: "The gross margin nobody goes below without a manager" }),
  })
  .meta({ id: "MarginRule" });

export const Person = z
  .strictObject({
    id: line(60).regex(/^[A-Za-z0-9._-]+$/, "Use letters, digits, dots, dashes and underscores"),
    name: line(120),
    role: z.enum(ROLES).meta({ description: "Managers also answer price exceptions." }),
    title: line(80),
    branch: Branch,
  })
  .meta({ id: "Person" });

/* ------------------------------------------------------------------ */
/* Documents and what the engine reads in them                         */
/* ------------------------------------------------------------------ */

export const Document = z
  .strictObject({
    id,
    origin: z.enum(ORIGINS).meta({ description: "rfq arrived by email, file was uploaded, paste was sent as text" }),
    channel: z.enum(CHANNELS),
    title: z.string(),
    from: z.strictObject({ name: z.string(), email: z.string().optional() }).nullable(),
    receivedAt: Moment.meta({ description: '"By Friday" is worked out from this moment' }),
    text: z.string().meta({ description: "Exactly what the engine reads. Spans index into it." }),
    attachment: z
      .strictObject({
        filename: z.string(),
        kind: z.enum(ATTACHMENT_KINDS),
        cover: z.string().optional().meta({ description: "The message it came with" }),
      })
      .optional(),
  })
  .meta({ id: "Document" });

const span = { start: Count, end: Count };
const Span = z.strictObject(span).meta({ id: "Span", description: "Characters start to end of the document's text" });

const LineSource = z
  .strictObject({
    ...span,
    text: z.string(),
    parts: z.array(z.strictObject({ ...span, kind: z.enum(["qty", "item", "price", "note"]) })),
  })
  .meta({ id: "LineSource", description: "The words a line was read from" });

const Candidate = z
  .strictObject({
    skuId: id,
    confidence: z.number().min(0).max(100),
    method: z.enum([
      "part-number",
      "house-number",
      "corrected",
      "partial",
      "cross-reference",
      "alias",
      "description",
    ]),
    evidence: z.array(z.string()).meta({ description: "Reasons a person can check" }),
  })
  .meta({ id: "Candidate", description: "An item the line could mean" });

const Band = z.enum(["high", "check", "low", "none"]).meta({
  description: "high is 90 and up, check 70 to 89, low under 70, none is nothing credible",
});

const Issue = z
  .strictObject({
    code: z.enum([
      "no-match",
      "low-confidence",
      "qty-unclear",
      "short-stock",
      "late",
      "below-floor",
      "below-cost",
      "awaiting-approval",
      "near-floor",
      "above-price",
      "cross-referenced",
      "unit-converted",
      "duplicate",
      "compliance",
      "look-again",
      "other-order",
    ]),
    severity: z.enum(["stop", "check", "info"]).meta({
      description: "stop needs a decision, check is worth a look, info is for the record",
    }),
    message: z.string(),
  })
  .meta({ id: "Issue" });

const Heading = line(300).meta({ description: 'The customer\'s own heading over the line: "Panel B", "Release 2, about 2 weeks out"' });

const LeftOff = z
  .strictObject({
    ...span,
    text: z.string().meta({ description: 'Those words: "scratch the HOM250"' }),
    how: z.enum(["taken-back", "marked", "cancelled"]).meta({
      description:
        'taken-back is a sentence that takes the line back, marked a mark on its row ("(skip)", "- NO"), cancelled that they cancel the whole order',
    }),
  })
  .meta({ id: "LeftOff", description: "The customer's own words that take a line off the order again" });

const ReadLine = z
  .strictObject({
    id: z.string().meta({ description: '"L1", "L2" and so on, in the order of the document' }),
    source: LineSource,
    qty: z.number(),
    written: z
      .strictObject({ qty: z.number().nullable(), unit: z.string().nullable() })
      .meta({ description: "What was literally written, before any conversion" }),
    conversion: z.string().nullable(),
    requestedPrice: z.number().nullable(),
    match: Candidate.nullable(),
    crossedFrom: CrossReference.nullable(),
    alternatives: z.array(Candidate),
    band: Band,
    noSubs: z.boolean(),
    substitute: SubstituteOffer.nullable().meta({ description: "What to offer instead, because the match is short or late" }),
    issues: z.array(Issue),
    leftOff: LeftOff.optional().meta({ description: "Absent on a line they want" }),
    said: z.array(Span).optional().meta({ description: "Where else in the text they speak of the line: a new count, a price, no substitutes" }),
    under: Heading.optional(),
  })
  .meta({ id: "ReadLine", description: "One line as the engine read it" });

const extracted = z.strictObject({ value: z.string(), span: Span.nullable() });

export const EngineResult = z
  .strictObject({
    header: z.strictObject({
      customerId: z.string().nullable(),
      customerMatchedBy: z.string().nullable(),
      contact: z.string().nullable(),
      po: extracted.nullable(),
      job: extracted.nullable(),
      needBy: extracted.nullable(),
      rush: extracted.nullable(),
      shipTo: extracted.nullable(),
      delivery: z.enum(DELIVERY_METHODS),
      noSubs: z.boolean(),
      company: z.string().nullable().optional().meta({ description: "Who a quote is for that goes to no account. Only a person sets it" }),
      byHand: z
        .array(z.enum(["delivery", "rush", "needBy", "shipTo", "po", "job", "contact", "company"]))
        .optional()
        .meta({ description: "What a person set. These have no words in the document" }),
    }),
    lines: z.array(ReadLine),
    ignored: z
      .array(z.strictObject({ ...span, reason: z.string() }))
      .meta({ description: "Text set aside: signatures, disclaimers, old threads" }),
    remarks: z
      .array(z.strictObject({ ...span, topic: z.enum(REMARK_TOPICS), customerId: id.optional() }))
      .meta({ description: "What else the message says and somebody has to read: who pays, how it ships, goods no line speaks of" }),
    stages: z.array(
      z.strictObject({
        id: z.enum(["read", "match", "stock", "substitute", "margin"]),
        ms: z.number(),
        summary: z.string(),
      }),
    ),
    ms: z.number().meta({ description: "Measured compute time" }),
  })
  .meta({ id: "EngineResult", description: "What was read from the document. It does not change afterwards." });

/* ------------------------------------------------------------------ */
/* What people decide                                                  */
/* ------------------------------------------------------------------ */

const ExceptionTerms = z
  .strictObject({
    skuId: id,
    uom: UnitOfMeasure.optional().meta({ description: "Left out where the answer is from before units were kept" }),
    qty: z.number().positive(),
    cost: Amount,
    floorPrice: Amount,
    customerId: id.nullable(),
  })
  .meta({
    id: "ExceptionTerms",
    description:
      "The line as the manager saw it. The yes stands for this item, unit and account, for no more of it, and while neither the cost nor the floor goes up. After that the line has to be asked about again.",
  });

export const PriceException = z
  .strictObject({
    price: Amount.positive(),
    reason: z.string(),
    was: Amount.positive().optional().meta({ description: "What the line was priced at before, when that cleared the floor" }),
    askedBy: z.string(),
    askedAt: Moment,
    status: z.enum(EXCEPTION_STATUSES),
    decidedBy: z.string().optional(),
    decidedAt: Moment.optional(),
    granted: Amount.positive().optional().meta({ description: "What the manager allowed, when it is another price" }),
    note: z.string().optional(),
    terms: ExceptionTerms.optional(),
  })
  .meta({ id: "PriceException", description: "A price under the floor, and what a manager said about it" });

export const SourcedItem = z
  .strictObject({
    mpn: line(80),
    brand: line(80),
    description: line(300),
    category: Category,
    uom: UnitOfMeasure,
    vendor: line(120),
    cost: Amount.positive(),
    leadDays: Count.max(3650),
  })
  .meta({ id: "SourcedItem", description: "A part you do not carry, bought in for this order. When its number is one of yours, whoever makes it, the higher of the two costs counts, and your category." });

export const Quantity = z.number().positive().max(1_000_000);
export const UnitPrice = Amount.positive();

export const LineDecision = z
  .strictObject({
    at: z
      .strictObject({
        ...{ start: z.number(), end: z.number() },
        skuId: z.string().nullable(),
        qty: z.number(),
        uom: UnitOfMeasure.optional(),
        customerId: z.string().nullable(),
      })
      .meta({
        description:
          "What it was decided on: where the words stand in the text, the item and the count they were read as, and the account they were read for. A decision follows its words when the lines get other numbers",
      }),
    skuId: id,
    inPlaceOf: id.meta({ description: "The item it was taken in the place of, because that one was short or late. Absent on an answer to which item they mean" }),
    sourced: SourcedItem,
    notCarried: z.boolean().meta({ description: "Somebody said that you do not carry it, whatever it was read as" }),
    qty: Quantity,
    price: UnitPrice,
    exception: PriceException,
    acceptShort: z.boolean().meta({ description: "Quote the item at its lead time instead of taking the substitute" }),
    approved: z.boolean(),
    removed: z.boolean().meta({
      description: "true leaves the line off the quote, false puts back one that the customer's own words took off",
    }),
  })
  .partial()
  .meta({ id: "LineDecision", description: "Only what a person changed. Whatever is absent stands as it was read." });

/* ------------------------------------------------------------------ */
/* The order as it stands                                              */
/* ------------------------------------------------------------------ */

/** A price of zero has no margin to speak of, and JSON has no way to write minus infinity. */
const margin = z.number().nullable();

const StockCheck = z
  .strictObject({
    status: z.enum(["in-stock", "transfer", "partial", "backorder"]),
    branch: Branch,
    onHand: z.number(),
    network: z.number(),
    short: z.number(),
    etaDays: z.number(),
    meetsNeedBy: z.boolean().nullable(),
    taken: z
      .strictObject({ qty: z.number(), lines: z.array(Count) })
      .optional()
      .meta({ description: "What lines before this one take of the same item, counted from 1. It is off the counts above already" }),
  })
  .meta({ id: "StockCheck" });

const PriceCheck = z
  .strictObject({
    basis: z.enum(PRICE_BASES),
    offered: z.number(),
    own: z.number().meta({ description: "What this account pays when it names no price. From one and a half times that on, the price they wrote is asked about (above-price)" }),
    cost: z.number(),
    tierPrice: z.number(),
    floorPrice: z.number(),
    targetPct: Share,
    floorPct: Share,
    marginPct: margin,
    status: z.enum(["healthy", "near-floor", "below-floor", "below-cost"]),
    recommended: z.number(),
    exposure: z.number().meta({ description: "Margin lost if the offered price stands, in dollars" }),
  })
  .meta({ id: "PriceCheck" });

const OrderLine = z
  .strictObject({
    id: z.string(),
    source: LineSource,
    sku: Item.nullable(),
    sourced: SourcedItem.nullable(),
    qty: z.number(),
    unitPrice: z.number(),
    extended: z.number(),
    marginPct: margin,
    stock: StockCheck.nullable(),
    price: PriceCheck.nullable(),
    confidence: z.number(),
    band: Band,
    substituted: SubstituteLink.extend({ inPlaceOf: id }).nullable().meta({
      description: "The item was taken in the place of another one. null when it answers which item they mean",
    }),
    offer: SubstituteOffer.nullable().meta({ description: "What could take the place of the item it has now, when that is short or late" }),
    issues: z.array(Issue),
    ready: z.boolean().meta({ description: "It has an item, and nothing about it waits for anybody" }),
    approved: z.boolean().meta({ description: "Somebody signed it off" }),
    removed: z.boolean(),
    leftOff: LeftOff.nullable().meta({
      description: "Their words that took it off, until somebody agrees (removed: true) or puts the line back (removed: false)",
    }),
    recovered: z.number().meta({ description: "Margin kept by holding the price, in dollars" }),
  })
  .meta({ id: "OrderLine", description: "One line at the item, quantity and price that stand now" });

const Totals = z
  .strictObject({
    lines: Count,
    subtotal: z.number(),
    cost: z.number(),
    marginPct: margin,
    freight: z.number(),
    freightLabel: z.string(),
    tax: z.number(),
    total: z.number(),
    recovered: z.number(),
  })
  .meta({ id: "Totals" });

export const Readiness = z
  .discriminatedUnion("kind", [
    z.strictObject({ kind: z.literal("ready") }),
    z.strictObject({ kind: z.literal("partial"), lineIds: z.array(z.string()), toAsk: Count }),
    z.strictObject({ kind: z.literal("fixes"), count: Count, waiting: z.array(z.string()), without: z.array(z.string()) }),
    z.strictObject({ kind: z.literal("look"), lineIds: z.array(z.string()) }),
    z.strictObject({ kind: z.literal("waiting"), lineIds: z.array(z.string()) }),
    z.strictObject({ kind: z.literal("empty") }),
  ])
  .meta({
    id: "Readiness",
    description:
      "ready, partial and fixes can be approved: approving accepts the open fixes. Only when fixes names lines under waiting does a manager have to answer those first, and without names the lines that have no item, which the quote goes out without. partial means those lines have no item. They hold nothing up, and the quote lists them under notQuoted: toAsk of them do not say which item they mean, and we do not carry the others. look means that which item or how many is not certain on those lines, or that the price they wrote is far above yours, so a person has to say yes to them (approved: true on the line) or change them. It also names the lines that the customer's own words took off (leftOff on the line): agree with removed: true, or put the line back with removed: false. waiting means that a manager has to answer, empty that there is nothing to sell.",
  });

/** What was read and what people decided, at today's stock and prices. */
const standing = {
  customer: z
    .strictObject({
      id: z.string().nullable(),
      name: z.string().nullable(),
      chosen: z.boolean().meta({ description: "Somebody picked the account, or said there is none" }),
    })
    .meta({ id: "OrderAccount" }),
  tier: Tier,
  branch: Branch,
  lines: z.array(OrderLine),
  totals: Totals,
  notices: z.array(AccountFlag).meta({ description: "To settle before goods leave. They never hold up a quote." }),
  readiness: Readiness,
  label: z.string().meta({ description: 'Where it stands in a few words: "3 fixes"' }),
  nextStep: z.string().meta({ description: 'What moves it forward: "Accept 3 fixes and approve"' }),
  result: EngineResult,
};

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

const QuoteLine = z
  .strictObject({
    position: z.number().int().positive(),
    skuId: id,
    mpn: line(80),
    brand: line(80),
    description: line(300),
    asWritten: block(2000),
    qty: Quantity,
    uom: UnitOfMeasure,
    unitPrice: Amount,
    extended: Amount,
    cost: Amount,
    marginPct: Share,
    recovered: Amount,
    recoveredFrom: z.enum(PRICE_BASES).optional(),
    exception: z.strictObject({ reason: block(1000), approvedBy: line(120) }).optional(),
    vendor: line(120).optional(),
    floorPct: Share.optional(),
    category: Category.optional(),
    availability: line(160),
    substitution: z.strictObject({ kind: z.enum(SUBSTITUTION_KINDS), note: block(600) }).optional(),
    compliance: Compliance.optional(),
    under: Heading.optional(),
  })
  .meta({ id: "QuoteLine" });

export const QuoteEvent = z
  .strictObject({
    kind: z.enum(EVENT_KINDS),
    at: Moment,
    by: line(120),
    note: block(1000).optional(),
    revision: z
      .number()
      .int()
      .positive()
      .optional()
      .meta({ description: "Only where it is about an earlier revision: the ERP took that one when it had been replaced already" }),
  })
  .meta({ id: "QuoteEvent" });

export const QuoteId = z
  .string()
  .regex(/^Q-\d{1,9}$/, 'Looks like "Q-10432"')
  .meta({ example: "Q-20001" });

export const Quote = z
  .strictObject({
    id: QuoteId,
    formerIds: z
      .array(QuoteId)
      .min(1)
      .max(20)
      .optional()
      .meta({ description: "Numbers it had before somebody else turned out to have them, oldest first" }),
    revision: z.number().int().positive().max(1000),
    rfqId: id.nullable(),
    sourceTitle: block(400),
    channel: z.enum(CHANNELS),
    receivedAt: Moment,
    createdAt: Moment,
    validUntil: Moment,
    customer: z.strictObject({
      id: id.nullable(),
      name: line(160),
      address: z.array(line(120)).max(6),
      terms: line(80),
      tier: Tier,
    }),
    contact: line(200).nullable(),
    po: line(120).nullable(),
    job: line(200).nullable(),
    needBy: Day.nullable().meta({
      description: "The day they need it by. null when they gave none, or when it had passed as the quote was filed",
    }),
    rush: z.boolean(),
    delivery: z.enum(DELIVERY_METHODS),
    shipTo: block(400).optional(),
    branch: Branch,
    lines: z.array(QuoteLine).min(1).max(MOST_LINES),
    notQuoted: z.array(z.strictObject({ text: block(2000), reason: line(200) })).max(MOST_LINES),
    notices: z.array(AccountFlag).max(FLAG_KINDS.length),
    totals: z.strictObject({
      lines: Count,
      subtotal: Amount,
      cost: Amount,
      marginPct: Share,
      freight: Amount,
      freightLabel: line(80, 0),
      tax: Amount,
      total: Amount,
      recovered: Amount,
    }),
    approval: z.strictObject({
      by: line(120, 0).meta({
        description:
          "The person who approved it, printed as the contact. Empty when a program did and named nobody: then the branch is the contact, and the history has the name of the key.",
      }),
      seconds: z.number().min(0),
      touches: Count,
    }),
    events: z.array(QuoteEvent).min(1).max(500),
  })
  .meta({ id: "Quote", description: "One approved revision, frozen on the day it was approved" });

export const QuoteStatus = z.enum(QUOTE_STATUSES).meta({ id: "QuoteStatus" });

export const Brand = z
  .strictObject({
    name: line(120),
    tagline: line(160, 0),
    address: z.array(line(120)).max(6),
    phone: line(40, 0),
    email: Email,
    accent: z.string().regex(/^#[0-9a-f]{6}$/i, 'Is not a color like "#3450b5"'),
    logo: z
      .string()
      .max(700_000)
      .regex(/^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+=*$/, "Has to be a PNG or JPEG as a data URL")
      .nullable(),
  })
  .meta({ id: "Brand", description: "What is printed on quotes" });

export const Organization = z
  .strictObject({
    id,
    name: line(120),
    brand: Brand,
    inboundAddresses: z.array(Email).meta({
      description: "Mail sent to these becomes requests. Whoever runs the server adds them.",
    }),
  })
  .meta({ id: "Organization" });

/* ------------------------------------------------------------------ */
/* What calls answer with                                              */
/* ------------------------------------------------------------------ */

export const Order = z
  .strictObject({
    id: id.meta({ example: "ord_7k2m9x4qd0vfw3h8c1tn" }),
    status: z.enum(ORDER_STATUSES),
    document: Document,
    ...standing,
    warnings: z.array(z.string()).meta({
      description:
        "What to know before answering it, in whole sentences: nobody vouches for the sender of a mail, an attachment could not be read, the request is too long to read at once, or the catalog has changed since somebody decided on a line.",
    }),
    decisions: z.record(z.string(), LineDecision).meta({
      description: "By the id each line has now. Where a changed catalog reads the request into other lines, a decision goes with the words it was made on, not with the number",
    }),
    exceptions: z
      .array(z.strictObject({ id, lineId: z.string(), ...PriceException.shape }))
      .meta({ description: "Prices under the floor that were asked for, one per line at the most" }),
    quoteId: z.string().nullable().meta({ description: "Set once the order has been approved" }),
    closed: z
      .strictObject({ by: z.string(), at: Moment, reason: z.string() })
      .nullable()
      .meta({ description: "Set when it was taken off the list without a quote" }),
    seconds: z.number().meta({ description: "Attention it took so far, not counting breaks" }),
    touches: Count.meta({ description: "Changes made by people" }),
    createdAt: Moment,
    updatedAt: Moment,
  })
  .meta({ id: "Order", description: "A document, what was read from it, what people decided and what that comes to" });

const AccountRef = z.strictObject({ id: z.string().nullable(), name: z.string() }).nullable();

export const DocumentSummary = z
  .strictObject({
    id,
    title: z.string(),
    from: z.string().nullable(),
    channel: z.enum(CHANNELS),
    origin: z.enum(ORIGINS),
    attachment: z.string().nullable().meta({ description: "File name" }),
    receivedAt: Moment,
    orderId: z.string(),
    status: z.enum(ORDER_STATUSES),
    label: z.string(),
    nextStep: z.string(),
    customer: AccountRef,
    lines: Count,
    total: z.number(),
    quoteId: z.string().nullable(),
  })
  .meta({ id: "DocumentSummary", description: "One request, as a row in a list" });

export const DocumentOnFile = z
  .strictObject({
    document: Document,
    orderId: z.string(),
    status: z.enum(ORDER_STATUSES),
    message: z
      .strictObject({
        id,
        subject: z.string(),
        senderVerified: z.boolean().nullable().meta({
          description: "false when the sender's domain says it did not send this. null when it cannot be told.",
        }),
        unread: z
          .array(z.strictObject({ filename: z.string(), reason: z.string() }))
          .meta({ description: "What could not be read, and why" }),
      })
      .nullable()
      .meta({ description: "Only for requests that came in by email" }),
  })
  .meta({ id: "DocumentOnFile" });

export const Reading = z
  .strictObject({ document: Document, ...standing })
  .meta({ id: "Reading", description: "What an order would look like. Nothing is stored." });

export const ExceptionInQueue = z
  .strictObject({
    id,
    orderId: z.string(),
    lineId: z.string(),
    title: z.string().meta({ description: "The subject of the request" }),
    customer: AccountRef,
    line: OrderLine,
    ...PriceException.shape,
  })
  .meta({ id: "ExceptionInQueue", description: "A price somebody asked for, with the line it is about" });

const ErpDelivery = z
  .strictObject({
    id,
    revision: Count,
    status: z.enum(DELIVERY_STATUSES).meta({
      description:
        "pending is tried again by itself for as long as the quote may still go. delivered means that the ERP said yes. failed is not sent again by itself, and lastError says whether the ERP may have it.",
    }),
    attempts: Count.meta({ description: "Tries since a person last asked for it" }),
    nextAttemptAt: Moment.nullable(),
    lastStatus: z.number().nullable().meta({ description: "The HTTP status the ERP last answered with" }),
    lastError: z.string().nullable().meta({
      description:
        "What came of it, in a sentence or two. It only says that the ERP has nothing where the ERP said so, or was not reached at all.",
    }),
    reference: z.string().nullable().meta({ description: "The order number the ERP gave it" }),
    releasedBy: z.string(),
    createdAt: Moment,
    deliveredAt: Moment.nullable(),
  })
  .meta({ id: "ErpDelivery" });

const SentEmail = z
  .strictObject({
    id,
    revision: Count,
    status: z.enum(MESSAGE_STATUSES).meta({
      description:
        "failed did not go out. unknown may have: the email service was reached and gave no clear answer. Sending the same message again uses the same key, so within a day the service does not send it twice.",
    }),
    to: z.array(z.string()),
    subject: z.string(),
    sentBy: z.string(),
    createdAt: Moment,
    sentAt: Moment.nullable(),
  })
  .meta({ id: "SentEmail" });

const QuoteRevision = z
  .strictObject({
    revision: Count,
    approvedAt: Moment,
    approvedBy: z.string(),
    lines: Count,
    total: z.number(),
    sentAt: Moment.nullable().meta({ description: "When this revision last went to the customer. null when it never did" }),
  })
  .meta({ id: "QuoteRevision" });

export const QuoteOnFile = z
  .strictObject({
    status: QuoteStatus.meta({
      description: "Where it stands today. For an earlier revision, where that one stood when the next replaced it",
    }),
    orderId: z.string().nullable().meta({ description: "null for a quote approved in a browser" }),
    revisions: z.array(QuoteRevision).meta({ description: "Every revision on file, the oldest first. ?revision= reads one" }),
    inHand: Count.nullable().meta({
      description: "The revision the customer has: the newest that was sent, won or lost. null when none went out",
    }),
    quote: Quote,
    warnings: z.array(z.string()).meta({
      description:
        "A sentence for each revision that was replaced or lost while the ERP was being asked, or while nobody knew whether it had it. Somebody has to look there.",
    }),
    erp: ErpDelivery.nullable().meta({ description: "The hand-off of this revision, once it is released" }),
    emails: z.array(SentEmail).meta({ description: "The last first" }),
  })
  .meta({ id: "QuoteOnFile" });

export const QuoteSummary = z
  .strictObject({
    id: QuoteId,
    revision: Count,
    status: QuoteStatus,
    orderId: z.string().nullable(),
    customer: z.strictObject({ id: z.string().nullable(), name: z.string() }),
    po: z.string().nullable(),
    job: z.string().nullable(),
    lines: Count,
    subtotal: z.number(),
    marginPct: Share,
    recovered: z.number(),
    total: z.number(),
    approvedBy: z.string(),
    createdAt: Moment,
    validUntil: Moment,
  })
  .meta({ id: "QuoteSummary", description: "The current revision of a quote, as a row in a list" });

export const FoundItem = z
  .strictObject({
    ...Item.shape,
    via: z.string().optional().meta({ description: 'What a search found it by: "Littelfuse FLNR030"' }),
  })
  .meta({ id: "FoundItem" });

const Scopes = z
  .array(z.enum(SCOPES))
  .min(1)
  .max(SCOPES.length)
  .meta({
    description:
      "read looks things up, write files and changes requests, quotes, items and accounts, admin sets floors, people and keys. None includes another.",
  });

export const ApiKey = z
  .strictObject({
    id,
    name: z.string(),
    prefix: z.string().meta({ description: "How the key starts, to tell one from another" }),
    scopes: Scopes,
    personId: z.string().nullable(),
    createdBy: z.string(),
    createdAt: Moment,
    lastUsedAt: Moment.nullable().meta({ description: "To the minute" }),
    expiresAt: Moment.nullable(),
    revokedAt: Moment.nullable(),
  })
  .meta({ id: "ApiKey", description: "What is known about a key. Never the key itself." });

export const NewApiKey = z
  .strictObject({
    name: line(80).meta({ description: "Where it is used: ERP nightly sync" }),
    scopes: Scopes,
    personId: id.optional().meta({ description: "Makes everything done with the key this person's work" }),
    expiresAt: Moment.optional(),
  })
  .meta({ id: "NewApiKey" });

export const ServerStatus = z
  .strictObject({
    mode: z.enum(["sandbox", "live"]).meta({ description: "sandbox until DATABASE_URL is set" }),
    time: Moment,
    connections: z
      .array(
        z.strictObject({
          id: z.enum(CONNECTIONS),
          ready: z.boolean(),
          missing: z.array(z.string()).meta({ description: "Variables that still have to be set" }),
        }),
      )
      .nullable()
      .meta({ description: "null on a live server until the call has a key" }),
    access: z
      .strictObject({
        organization: z.strictObject({ id, name: z.string() }),
        key: z.strictObject({
          id,
          name: z.string(),
          scopes: Scopes,
          expiresAt: Moment.nullable().meta({ description: "null when it does not run out" }),
        }),
        person: Person.nullable().meta({ description: "Whose work a call with these headers is" }),
        people: z.array(Person),
        inboundAddresses: z.array(z.string()),
      })
      .nullable()
      .meta({ description: "What the key opens. null without one." }),
  })
  .meta({ id: "ServerStatus" });
export type ServerStatus = z.output<typeof ServerStatus>;

export const LoggedChange = z
  .strictObject({
    id: Count,
    at: Moment,
    action: z.string().meta({ description: '"order.approved"' }),
    targetId: z.string(),
    by: z.string(),
    keyId: z.string().nullable(),
    requestId: z.string().nullable(),
    detail: z.record(z.string(), z.unknown()),
  })
  .meta({ id: "LoggedChange" });

/* ------------------------------------------------------------------ */
/* The two sides agree                                                 */
/* ------------------------------------------------------------------ */

type SameKeys<A, B> = [Exclude<keyof A, keyof B>, Exclude<keyof B, keyof A>] extends [never, never]
  ? true
  : { missing: Exclude<keyof A, keyof B>; extra: Exclude<keyof B, keyof A> };

/** What the schema lets through is the type, and it leaves no field of the type out. */
type Agree<Shape, S extends z.ZodType> =
  z.output<S> extends Shape ? SameKeys<Required<Shape>, Required<z.output<S>>> : false;

type Checks = [
  Agree<T.Attrs, typeof Attributes>,
  Agree<T.Sku, typeof Item>,
  Agree<T.Customer, typeof Account>,
  Agree<T.MarginRule, typeof MarginRule>,
  Agree<T.Person, typeof Person>,
  Agree<T.SourceDoc, typeof Document>,
  Agree<T.EngineResult, typeof EngineResult>,
  Agree<T.OrderHeader, (typeof EngineResult)["shape"]["header"]>,
  Agree<T.OrderLine, typeof ReadLine>,
  Agree<T.PriceException, typeof PriceException>,
  Agree<T.SourcedItem, typeof SourcedItem>,
  Agree<T.LineDecision, typeof LineDecision>,
  Agree<T.Quote, typeof Quote>,
  Agree<T.QuoteLine, typeof QuoteLine>,
  Agree<T.OrderTotals, (typeof Quote)["shape"]["totals"]>,
  Agree<T.QuoteEvent, typeof QuoteEvent>,
  Agree<T.Brand, typeof Brand>,
  Agree<T.Readiness, typeof Readiness>,
];
/**
 * An error here means a field was added to or changed in types.ts, and names it.
 * Change the schema above, the table in db/schema.ts and the mapping in db/map.ts
 * to match.
 */
export const schemasAgree: Checks extends true[] ? true : Checks = true;
