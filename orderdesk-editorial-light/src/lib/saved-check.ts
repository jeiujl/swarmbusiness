import { CATEGORY_BY_ID, TIERS } from "@/data/categories";
import { BRANCHES, DEFAULT_BRAND, PERSON_BY_ID } from "@/data/company";
import type { AddedLine } from "@/lib/added-lines";
import { DEMO_BOOK } from "@/lib/book";
import { numberOf, seedFor, type FloorOverrides, type Work } from "@/lib/desk";
import type { DetailsChange } from "@/lib/order-details";
import type { Saved, SavedView } from "@/lib/store";
import type {
  Brand,
  DecidedAt,
  ExceptionTerms,
  LineDecision,
  OrderTotals,
  PriceException,
  Quote,
  QuoteEvent,
  QuoteLine,
  Sku,
  SourceDoc,
  SourcedItem,
} from "@/lib/types";

/**
 * What is saved in a browser may be damaged, or come from an older version. It
 * is checked entry by entry: one that cannot be used is left out, and never
 * takes the others with it.
 */

type Test = (value: unknown) => boolean;
type Fields = Record<string, unknown>;

export const isRecord = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isText: Test = (value) => typeof value === "string";
const isNumber: Test = (value) => Number.isFinite(value);
const isFlag: Test = (value) => typeof value === "boolean";
const isDate: Test = (value) => typeof value === "string" && !Number.isNaN(Date.parse(value));
const oneOf = (...known: string[]): Test => (value) => known.includes(value as string);
const orNull = (test: Test): Test => (value) => value === null || test(value);
const maybe = (test: Test): Test => (value) => value === undefined || test(value);
const every = (test: Test): Test => (value) => Array.isArray(value) && value.every(test);

/** Asks about every field of a type, so a new one cannot be forgotten here. */
const shaped =
  <T>(fields: { [Field in keyof T]-?: Test }) =>
  (value: unknown): value is T =>
    isRecord(value) && Object.entries<Test>(fields).every(([field, test]) => test(value[field]));

const listOf = <T>(value: unknown, test: (entry: unknown) => entry is T): T[] =>
  Array.isArray(value) ? value.filter(test) : [];

/** The entries of a record that make something, under the keys they had. */
function recordOf<T>(value: unknown, make: (entry: unknown, key: string) => T | null): Record<string, T> {
  const entries = Object.entries(isRecord(value) ? value : {}).map(([key, entry]) => [key, make(entry, key)] as const);
  return Object.fromEntries(entries.filter((entry): entry is [string, T] => entry[1] !== null));
}

const isCategory: Test = (value) => typeof value === "string" && value in CATEGORY_BY_ID;
const isTier = oneOf(...TIERS);
const isBranch = oneOf(...BRANCHES.map(({ id }) => id));
const isChannel = oneOf("email", "pdf", "text");
const isUom = oneOf("EA", "FT", "RL", "BX", "PK", "CS", "CYL", "BG", "PR", "LB");

const isDoc = shaped<SourceDoc>({
  id: isText,
  origin: oneOf("rfq", "paste", "file"),
  channel: isChannel,
  title: isText,
  from: orNull(shaped<{ name: string; email?: string }>({ name: isText, email: maybe(isText) })),
  receivedAt: isDate,
  text: isText,
  attachment: maybe(
    shaped<NonNullable<SourceDoc["attachment"]>>({
      filename: isText,
      kind: oneOf("scan", "digital"),
      cover: maybe(isText),
    }),
  ),
});

const isException = shaped<PriceException>({
  price: isNumber,
  reason: isText,
  was: maybe(isNumber),
  askedBy: isText,
  askedAt: isDate,
  status: oneOf("waiting", "approved", "declined"),
  decidedBy: maybe(isText),
  decidedAt: maybe(isDate),
  granted: maybe(isNumber),
  note: maybe(isText),
  terms: maybe(
    shaped<ExceptionTerms>({
      skuId: isText,
      uom: maybe(isUom),
      qty: isNumber,
      cost: isNumber,
      floorPrice: isNumber,
      customerId: orNull(isText),
    }),
  ),
});

const isSourced = shaped<SourcedItem>({
  mpn: isText,
  brand: isText,
  description: isText,
  category: isCategory,
  uom: isUom,
  vendor: isText,
  cost: isNumber,
  leadDays: isNumber,
});

const isDecision = shaped<LineDecision>({
  at: maybe(
    shaped<DecidedAt>({ start: isNumber, end: isNumber, skuId: orNull(isText), qty: isNumber, uom: maybe(isUom), customerId: orNull(isText), reworded: maybe(isFlag) }),
  ),
  skuId: maybe(isText),
  inPlaceOf: maybe(isText),
  sourced: maybe(isSourced),
  notCarried: maybe(isFlag),
  qty: maybe(isNumber),
  price: maybe(isNumber),
  exception: maybe(isException),
  acceptShort: maybe(isFlag),
  approved: maybe(isFlag),
  removed: maybe(isFlag),
});

const DETAILS: { [Field in keyof DetailsChange]-?: Test } = {
  delivery: oneOf("delivery", "will-call"),
  rush: isFlag,
  needBy: orNull(isDate),
  shipTo: orNull(isText),
  po: orNull(isText),
  job: orNull(isText),
  contact: orNull(isText),
  company: orNull(isText),
};

function detailsIn(value: unknown): DetailsChange | null {
  const said = isRecord(value) ? value : {};
  const usable = Object.entries(DETAILS).filter(([field, test]) => field in said && test(said[field]));
  return usable.length > 0 ? Object.fromEntries(usable.map(([field]) => [field, said[field]])) : null;
}

const isShapedLine = shaped<AddedLine>({
  id: (id) => typeof id === "string" && /^A\d+$/.test(id),
  skuId: maybe(isText),
  qty: isNumber,
  words: maybe(isText),
  span: maybe(shaped<NonNullable<AddedLine["span"]>>({ start: isNumber, end: isNumber })),
  requestedPrice: maybe(isNumber),
  from: maybe(isText),
  wasUnread: maybe(isFlag),
  reworded: maybe(isFlag),
  by: isText,
});

/** One that says neither which item nor what they call it is no line. */
const isAddedLine = (value: unknown): value is AddedLine =>
  isShapedLine(value) && (value.skuId ?? value.words ?? value.span) !== undefined;

const isAnswer = shaped<NonNullable<Work["answers"]>[number]>({ docId: isText, words: isText });

const isEvent = shaped<QuoteEvent>({
  kind: oneOf("approved", "revised", "sent", "won", "lost", "released"),
  at: isDate,
  by: isText,
  note: maybe(isText),
  revision: maybe(isNumber),
});

const isQuoteLine = shaped<QuoteLine>({
  position: isNumber,
  skuId: isText,
  mpn: isText,
  brand: isText,
  description: isText,
  asWritten: isText,
  qty: isNumber,
  uom: isUom,
  unitPrice: isNumber,
  extended: isNumber,
  cost: isNumber,
  marginPct: isNumber,
  recovered: isNumber,
  recoveredFrom: maybe(isText),
  exception: maybe(shaped<{ reason: string; approvedBy: string }>({ reason: isText, approvedBy: isText })),
  vendor: maybe(isText),
  floorPct: maybe(isNumber),
  category: maybe(isCategory),
  availability: isText,
  substitution: maybe(
    shaped<NonNullable<QuoteLine["substitution"]>>({ kind: oneOf("stand-in", "cross-reference"), note: isText }),
  ),
  compliance: maybe(isText),
  under: maybe(isText),
});

const isTotals = shaped<OrderTotals>({
  lines: isNumber,
  subtotal: isNumber,
  cost: isNumber,
  marginPct: isNumber,
  freight: isNumber,
  freightLabel: isText,
  tax: isNumber,
  total: isNumber,
  recovered: isNumber,
});

const isQuote = shaped<Quote>({
  id: isText,
  formerIds: maybe(every(isText)),
  revision: isNumber,
  rfqId: orNull(isText),
  sourceTitle: isText,
  channel: isChannel,
  receivedAt: isDate,
  createdAt: isDate,
  validUntil: isDate,
  customer: shaped<Quote["customer"]>({
    id: orNull(isText),
    name: isText,
    address: every(isText),
    terms: isText,
    tier: isTier,
  }),
  contact: orNull(isText),
  po: orNull(isText),
  job: orNull(isText),
  needBy: orNull(isDate),
  rush: isFlag,
  delivery: oneOf("delivery", "will-call"),
  shipTo: maybe(isText),
  branch: isBranch,
  lines: every(isQuoteLine),
  notQuoted: every(shaped<Quote["notQuoted"][number]>({ text: isText, reason: isText })),
  notices: every(shaped<Quote["notices"][number]>({ kind: isText, note: isText })),
  totals: isTotals,
  approval: shaped<Quote["approval"]>({ by: isText, seconds: isNumber, touches: isNumber }),
  events: every(isEvent),
});

export const isSku = shaped<Sku>({
  id: isText,
  mpn: isText,
  brand: isText,
  description: isText,
  kind: isText,
  category: isCategory,
  attrs: isRecord,
  uom: isUom,
  pack: maybe(shaped<NonNullable<Sku["pack"]>>({ qty: isNumber, unit: isText, label: isText })),
  cost: isNumber,
  list: isNumber,
  stock: shaped<Sku["stock"]>({ RFD: isNumber, MSN: isNumber, DBQ: isNumber }),
  leadDays: isNumber,
  aliases: every(isText),
  subs: every(shaped<Sku["subs"][number]>({ skuId: isText, grade: isText, note: isText })),
  replaces: every(shaped<Sku["replaces"][number]>({ brand: isText, mpn: isText })),
  compliance: maybe(isText),
});

const floorsIn = (value: unknown): FloorOverrides =>
  recordOf(value, (tiers, category) => {
    const known = recordOf(tiers, (floor, tier) => (isTier(tier) && isNumber(floor) ? (floor as number) : null));
    return isCategory(category) && Object.keys(known).length > 0 ? known : null;
  });

const numberIn = (value: unknown): number => (isNumber(value) ? (value as number) : 0);
const textIn = (value: unknown): string | undefined => (isText(value) ? (value as string) : undefined);

/** An order whose quote is gone is open again: there is nothing left that says it was filed. */
function workIn(value: unknown, docId: string, isOnFile: (quoteId: string) => boolean): Work | null {
  if (!isRecord(value) || !isRecord(value.decisions)) return null;
  const saidId = textIn(value.quoteId) ?? null;
  const quoteId = saidId && (isOnFile(saidId) || seedFor(docId)?.quote?.id === saidId) ? saidId : null;
  const { customerId } = value;
  const added = listOf(value.added, isAddedLine);
  const owner = textIn(value.owner);
  const details = detailsIn(value.details);
  const detailsBy = textIn(value.detailsBy);
  const answers = listOf(value.answers, isAnswer);
  const text = textIn(value.text);
  return {
    decisions: recordOf(value.decisions, (decision) => (isDecision(decision) ? decision : null)),
    ...(text !== undefined && { text }),
    ...(added.length > 0 ? { added } : {}),
    ...(customerId === null || isText(customerId) ? { customerId: customerId as string | null } : {}),
    ...(details ? { details, ...(detailsBy && { detailsBy }) } : {}),
    ...(owner ? { owner } : {}),
    ...(isFlag(value.setAside) ? { setAside: value.setAside as boolean } : {}),
    seconds: numberIn(value.seconds),
    activeAt: numberIn(value.activeAt),
    touches: numberIn(value.touches),
    quoteId,
    approved: value.approved === true && quoteId !== null,
    ...(answers.length > 0 && quoteId !== null ? { answers } : {}),
    ...(isRecord(value.floors) ? { floors: floorsIn(value.floors) } : {}),
    bookVersion: textIn(value.bookVersion) ?? DEMO_BOOK.version,
  };
}

const BRAND_FIELDS: { [Field in keyof Brand]: Test } = {
  name: isText,
  tagline: isText,
  address: every(isText),
  phone: isText,
  email: isText,
  accent: (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value),
  logo: orNull((value) => typeof value === "string" && value.startsWith("data:image/")),
};

function brandIn(value: unknown): Brand {
  const said = isRecord(value) ? value : {};
  const usable = Object.entries(BRAND_FIELDS).filter(([field, test]) => test(said[field]));
  return { ...DEFAULT_BRAND, ...Object.fromEntries(usable.map(([field]) => [field, said[field]])) };
}

/** Before every version was kept, only the one a customer still had was, in a field of its own. */
function earlierIn({ earlier, inHand }: Record<string, unknown>): Record<string, Quote[]> {
  const all = recordOf(earlier, (quotes) => {
    const usable = listOf(quotes, isQuote);
    return usable.length > 0 ? usable : null;
  });
  return { ...recordOf(inHand, (quote) => (isQuote(quote) ? [quote] : null)), ...all };
}

/** Everything saved that can be used. What was never saved comes back empty. */
export function usableDesk(value: unknown): Saved {
  const saved = isRecord(value) ? value : {};
  const quotes = listOf(saved.quotes, isQuote);
  const renumbered = recordOf(saved.renumbered, (id) => textIn(id) ?? null);
  // A damaged quote is not shown, but somebody has a piece of paper with its number on it.
  const given = [...(Array.isArray(saved.quotes) ? saved.quotes : []), ...Object.keys(renumbered).map((id) => ({ id }))];
  const numbers = given.map((quote) => numberOf(textIn(isRecord(quote) ? quote.id : null) ?? "")).filter(Number.isFinite);
  const onFile = new Set([...quotes.map(({ id }) => id), ...Object.keys(renumbered)]);
  const saidWho = textIn(saved.personId) ?? "";
  const personId = saidWho in PERSON_BY_ID ? saidWho : Object.keys(PERSON_BY_ID)[0];
  const docs = listOf(saved.docs, isDoc);
  const pasted = new Set(docs.map(({ id }) => id));
  return {
    docs,
    work: recordOf(saved.work, (value, docId) => {
      const work = workIn(value, docId, (id) => onFile.has(id));
      // From before a pasted request kept its owner: it was whoever was signed in.
      return work && pasted.has(docId) && !work.owner ? { ...work, owner: personId } : work;
    }),
    quotes,
    events: recordOf(saved.events, (events) => (Array.isArray(events) ? listOf(events, isEvent) : null)),
    earlier: earlierIn(saved),
    renumbered,
    lastNumber: Math.max(...[saved.lastNumber, ...numbers].filter(isNumber) as number[], 0),
    floors: floorsIn(saved.floors),
    brand: brandIn(saved.brand),
    personId,
    views: listOf(saved.views, shaped<SavedView>({ id: isText, name: isText, query: isText })),
  };
}
