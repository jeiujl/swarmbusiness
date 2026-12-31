import { BRANCH_BY_ID, BRANCHES } from "@/data/company";
import { isAdded, isAnswered, isInOurWords } from "@/lib/added-lines";
import { beyond, type Offer } from "@/lib/allowance";
import { DEMO_BOOK, type BookIndex } from "@/lib/book";
import { chargesOn, goodThrough, WITHOUT_ACCOUNT } from "@/lib/charges";
import { applyChange, isDecided, linesAt } from "@/lib/decisions";
import { sells, toSellingUnits } from "@/lib/engine/convert";
import { substituteFor } from "@/lib/engine/substitutes";
import { ouncesIn, unitOf, type Unit } from "@/lib/engine/units";
import { holds as holdsOf, volumeIn } from "@/lib/engine/volumes";
import { daysBetween, percent, plural, quantity, unitMoney } from "@/lib/format";
import { isUnclear, noMatchOf } from "@/lib/no-match";
import { onFile } from "@/lib/on-file";
import { contactOf, dayToMeet, isByHand, withDetails, type DetailsChange } from "@/lib/order-details";
import { checkPrice, isFarAbove, marginPct, marginStatus, roundCents, roundPrice } from "@/lib/pricing";
import { emptyShelf, leftOf, type Shelf } from "@/lib/shelf";
import { checkStock, needsStandIn, networkStock } from "@/lib/stock";
import { soldAlike, soldQty } from "@/lib/units-sold";
import type {
  AccountFlag,
  BranchId,
  Customer,
  EngineResult,
  ExceptionTerms,
  Issue,
  LineDecision,
  MarginRules,
  OrderLine,
  OrderTotals,
  PriceBasis,
  PriceCheck,
  PriceException,
  Quote,
  QuoteEvent,
  QuoteLine,
  Readiness,
  Sku,
  SourceDoc,
  SourcedItem,
  StockCheck,
  SubstituteOffer,
  Tier,
  WorkingLine,
  WorkingOrder,
} from "@/lib/types";

/**
 * Combines what the engine found with what a person decided. Nothing here is
 * stored: the workbench, the inbox, the quote and the API all derive from the
 * same two inputs, so they can never disagree.
 */

export type Decisions = Record<string, LineDecision>;

export interface OrderContext {
  book: BookIndex;
  customer: Customer | null;
  tier: Tier;
  branch: BranchId;
  /** Days from the day the request arrived to the day it is needed. */
  needByDays: number | null;
  rules: MarginRules;
  /** For one line of an order: where it stands, from 1, and the shelf it shares with the others. */
  beside?: { n: number; shelf: Shelf };
}

export function orderContext(
  result: EngineResult,
  receivedAt: string,
  rules: MarginRules,
  customerId: string | null = result.header.customerId,
  book: BookIndex = DEMO_BOOK,
): OrderContext {
  const customer = book.customer(customerId);
  const needBy = result.header.needBy?.value;
  return {
    book,
    customer,
    tier: customer?.tier ?? "counter",
    branch: (customer ?? WITHOUT_ACCOUNT).branch,
    needByDays: needBy ? daysBetween(receivedAt, needBy) : null,
    rules,
  };
}

/** Another day needed can call for a substitute, or make one needless. */
function withSubstitutes(result: EngineResult, { branch, needByDays, book }: OrderContext): EngineResult {
  const skuOf = (id: string) => book.sku(id) ?? undefined;
  return {
    ...result,
    lines: result.lines.map((line) => {
      const sku = book.sku(line.match?.skuId);
      return sku ? { ...line, substitute: substituteFor({ sku, qty: line.qty, branch, needByDays, noSubs: line.noSubs }, skuOf) } : line;
    }),
  };
}

/** What was read, with what a person set about the whole order, and the terms that follow from both. */
export function readWith(
  read: EngineResult,
  details: DetailsChange | undefined,
  { receivedAt, rules, customerId, book }: { receivedAt: string; rules: MarginRules; customerId: string | null; book: BookIndex },
): { result: EngineResult; ctx: OrderContext } {
  const header = withDetails(read.header, details);
  const told = header === read.header ? read : { ...read, header };
  const ctx = orderContext(told, receivedAt, rules, customerId, book);
  return { result: isByHand(header, "needBy") ? withSubstitutes(told, ctx) : told, ctx };
}

/**
 * Gives a sourced part the shape of a catalog item, so pricing and quoting treat it alike.
 * One that is in our catalog after all goes by the higher of the two costs and by our category:
 * a cost typed too low would take its floor down with it.
 */
export function sourcedSku(lineId: string, item: SourcedItem, book: BookIndex): Sku {
  const ours = onFile(book, item);
  const cost = Math.max(item.cost, ours?.cost ?? 0);
  return {
    id: `SPECIAL-${lineId}`,
    mpn: item.mpn,
    brand: item.brand,
    description: item.description,
    kind: "special order",
    category: ours?.item.category ?? item.category,
    attrs: {},
    uom: item.uom,
    cost,
    list: cost,
    stock: { RFD: 0, MSN: 0, DBQ: 0 },
    leadDays: item.leadDays,
    aliases: [],
    subs: [],
    replaces: [],
  };
}

/** Engine issues that a person's decision has already answered. */
function settled(issue: Issue, decision: LineDecision): boolean {
  const picked = decision.skuId != null || decision.sourced != null;
  switch (issue.code) {
    case "low-confidence":
    case "no-match":
      return picked || decision.approved === true;
    case "qty-unclear":
      return decision.qty != null || decision.approved === true;
    case "duplicate":
      return picked || decision.qty != null || decision.approved === true;
    case "cross-referenced":
      return picked;
    case "look-again":
      return isDecided(decision);
    default:
      return false;
  }
}

/** A count that was rounded wants a yes. After that it is only worth knowing. */
const asSeen = (issue: Issue, { qty, approved }: LineDecision): Issue =>
  issue.code === "unit-converted" && issue.severity === "check" && (qty != null || approved === true)
    ? { ...issue, severity: "info" }
    : issue;

/** "8 in Rockford, 5 in Madison". The branch it would ship from comes first. "after line 1" where that takes the rest. */
function whereItIs(sku: Sku, { branch, taken }: StockCheck): string {
  const near = [BRANCH_BY_ID[branch], ...BRANCHES.filter(({ id }) => id !== branch)];
  const { stock } = leftOf(sku, branch, taken?.qty);
  const have = near.filter(({ id }) => stock[id] > 0).map(({ id, city }) => `${quantity(stock[id])} in ${city}`).join(", ");
  if (!taken || networkStock(sku) === 0) return have || "None on hand at any branch";
  return `${have || "None left"} after ${linesAt(taken.lines)}`;
}

function stockIssue(sku: Sku, stock: StockCheck, decision: LineDecision): Issue | null {
  if (decision.sourced || !needsStandIn(stock)) return null;
  const severity = decision.acceptShort ? "info" : "stop";
  if (stock.short > 0) {
    return {
      code: "short-stock",
      severity,
      message: `${whereItIs(sku, stock)}, ${quantity(stock.short)} short. Vendor lead time is ${plural(stock.etaDays, "day")}.`,
    };
  }
  return {
    code: "late",
    severity,
    message: `${whereItIs(sku, stock)}. Ready in ${BRANCH_BY_ID[stock.branch].city} in ${plural(stock.etaDays, "day")}, after the date they need it.`,
  };
}

/* ------------------------------------------------------------------ */
/* What a manager's yes covers                                         */
/* ------------------------------------------------------------------ */

/** The line as it stands, to keep with a manager's answer. */
export function termsOf({ sku, qty, price }: WorkingLine, { customer }: Pick<OrderContext, "customer">): ExceptionTerms | undefined {
  if (!sku || !price) return undefined;
  return { skuId: sku.id, uom: sku.uom, qty, cost: price.cost, floorPrice: price.floorPrice, customerId: customer?.id ?? null };
}

/**
 * What a line was priced at before a price that a manager has to allow: what it stands at, what is
 * on file with the ask, or what it would have gone out at untouched. Undefined where none of them
 * clears the floor, because then it never had another price.
 */
export function priceBefore({ price, unitPrice }: Pick<WorkingLine, "price" | "unitPrice">, exception?: PriceException): number | undefined {
  return price ? [unitPrice, exception?.was, price.offered].find((at) => at !== undefined && at >= price.floorPrice) : undefined;
}

const beyondYes = ({ terms, decidedBy, granted, price }: PriceException, now: Offer): string | null =>
  beyond({ by: decidedBy!, price: granted ?? price, seen: terms }, now);

/** Why the yes on file no longer covers this line. Null when it does, and when there is none. */
export function outgrown(line: WorkingLine, exception: PriceException | undefined, ctx: Pick<OrderContext, "customer">): string | null {
  const terms = termsOf(line, ctx);
  return terms && exception?.status === "approved" ? beyondYes(exception, { ...terms, unitPrice: line.unitPrice }) : null;
}

function marginIssue(
  unitPrice: number,
  margin: number,
  price: PriceCheck,
  exception: PriceException | undefined,
  offer: Offer,
): Issue | null {
  const status = marginStatus(margin, price.floorPct);
  if (status === "healthy") return null;
  if (status === "near-floor") {
    return {
      code: "near-floor",
      severity: "info",
      message: `${percent(margin)} margin sits just above the ${percent(price.floorPct)} floor.`,
    };
  }

  const gap =
    status === "below-cost"
      ? `Below cost at ${percent(margin)} margin. The floor is ${percent(price.floorPct)}.`
      : `${percent(margin)} margin is under the ${percent(price.floorPct)} floor.`;
  if (exception?.status === "waiting") {
    return {
      code: "awaiting-approval",
      severity: "stop",
      message: `${gap} ${exception.askedBy} asked a manager to approve ${unitMoney(unitPrice)}.`,
    };
  }
  const why = exception?.status === "approved" ? beyondYes(exception, offer) : null;
  if (exception?.status === "approved" && why === null) {
    return {
      code: status,
      severity: "info",
      message: `${gap} Approved by ${exception.decidedBy}: ${exception.reason}`,
    };
  }
  const answer =
    exception?.status === "declined"
      ? ` Declined by ${exception.decidedBy}${exception.note ? `: ${exception.note}` : "."}`
      : why
        ? ` ${why}`
        : "";
  return { code: status, severity: "stop", message: `${gap}${answer}` };
}

/** A price of theirs that is far above ours, until somebody says which of the two it is. */
function aboveIssue(price: PriceCheck, qty: number, decision: LineDecision): Issue | null {
  if (decision.price != null || decision.approved === true || !isFarAbove(price)) return null;
  const { offered, own } = price;
  const isRow = qty > 1 && Math.abs(offered - own * qty) <= own * qty * 0.01;
  const why = isRow ? ` That is what ${quantity(qty)} come to.` : "";
  return { code: "above-price", severity: "check", message: `They wrote ${unitMoney(offered)}, our price is ${unitMoney(own)}.${why}` };
}

/* ------------------------------------------------------------------ */
/* Another item than the one we matched                                */
/* ------------------------------------------------------------------ */

/** What they wrote, in the units of one item. */
interface Asked {
  qty: number;
  /** Price they named. Null when it was for something sold in another unit. */
  requested: number | null;
  issues: Issue[];
}

/** "2 rolls of 250 ft", "2 boxes of 10" and "2 five gallon buckets": the size of what they counted. */
function sizesIn({ text, start, parts }: OrderLine["source"], unit: Unit | null) {
  const words = (kind: "item" | "qty") =>
    parts.filter((part) => part.kind === kind).map((part) => text.slice(part.start - start, part.end - start)).join(" ");
  const size = (found: RegExpExecArray | null) => (found ? Number(found[1]) : null);
  return {
    length: size(/(?<![\d./])(\d{2,4})[\s-]?(?:ft|feet|foot)\b/i.exec(words("item"))),
    inEach: size(/\bof\s+(\d{1,4})\b/i.exec(words("qty"))),
    // The gallons of "2 gallons" are counted already.
    volume: ouncesIn(unit) === null ? volumeIn(`${words("qty")} ${words("item")}`) : null,
  };
}

/** Whether a count for one item means the same for the other. "2 gallons" is not as many quarts. */
function countsAlike({ written, source }: OrderLine, a: Sku, b: Sku): boolean {
  const unit = written.unit ? unitOf(written.unit) : null;
  const isVolume = ouncesIn(unit) !== null || sizesIn(source, unit).volume !== null;
  return soldAlike(a, b) && (!isVolume || holdsOf(a) === holdsOf(b));
}

/** A price that is not for a foot, a roll or a thousand, but for whatever they were counting. */
const NAMES_A_UNIT = /(?:\/|\bper\s|\ban?\s)\s*(?!ea\b|each\b|pcs?\b|piece\b)[a-z\d]|\d\s*[mc]\b/i;

const forOneOfThem = ({ source: { text, start, parts } }: OrderLine): boolean =>
  !parts.some(({ kind, start: from, end }) => kind === "price" && NAMES_A_UNIT.test(text.slice(from - start, end - start)));

/**
 * The count and the price of a line for the item it has now. Both belong to the
 * item and unit they were written for, so another one that is sold differently is
 * counted again from what they wrote, and keeps no price that was not for it.
 */
function askedOf(line: OrderLine, matched: Sku | null, sku: Sku): Asked {
  const { written, issues } = line;
  if (matched && (sku.id === matched.id || countsAlike(line, matched, sku))) return { qty: line.qty, requested: line.requestedPrice, issues };
  if (written.qty === null) return { qty: line.qty, requested: null, issues };

  const unit = written.unit ? unitOf(written.unit) : null;
  const { inEach, volume, ...said } = sizesIn(line.source, unit);
  // A line added by hand is for the very roll that was picked then.
  const length = said.length ?? (isAdded(line) && matched?.pack?.unit === "FT" ? matched.pack.qty : null);
  const into = (item: Sku) => toSellingUnits(item, written.qty!, unit, length, inEach, holdsOf(item) === null ? null : volume);
  const { qty, conversion, rounded, doubt } = into(sku);
  const unclear = sells(sku, unit)
    ? doubt
    : `They asked for ${quantity(written.qty)} ${written.unit}, and we do not sell this by the ${unit === "FT" ? "foot" : unit === "LB" ? "pound" : written.unit?.replace(/s$/, "")}. How many do they need?`;

  const before = matched && into(matched).doubt;
  const kept = issues.filter(({ code, message }) => code !== "unit-converted" && !(code === "qty-unclear" && (unclear || message === before)));
  if (unclear) kept.push({ code: "qty-unclear", severity: "stop", message: unclear });
  else if (conversion) kept.push({ code: "unit-converted", severity: rounded ? "check" : "info", message: `${conversion}.` });
  // Nothing matched, so the price is still as they wrote it. It holds for the pieces they counted.
  const holds = !matched && !unclear && !conversion && forOneOfThem(line);
  return { qty, requested: holds ? line.requestedPrice : null, issues: kept };
}

/** The item a line has after these choices. */
function itemOn(line: OrderLine, { skuId, sourced, notCarried }: LineDecision, book: BookIndex): Sku | null {
  if (notCarried) return null;
  return sourced ? sourcedSku(line.id, sourced, book) : (book.sku(skuId) ?? book.sku(line.match?.skuId));
}

/** Which item it is and how many, before anybody asks whether we have them. */
function goodsOn(line: OrderLine, decision: LineDecision, book: BookIndex): { sku: Sku | null; qty: number; asked: Asked } {
  const sku = itemOn(line, decision, book);
  // Without an item there is no unit of ours to count in, so it is as many as they wrote.
  const asked = sku ? askedOf(line, book.sku(line.match?.skuId), sku) : { qty: line.written.qty ?? line.qty, requested: null, issues: line.issues };
  const wanted = decision.qty ?? asked.qty;
  return { sku, qty: sku ? soldQty(sku.uom, wanted) : wanted, asked };
}

const isOff = (line: OrderLine, decision: LineDecision): boolean => decision.removed ?? line.leftOff !== undefined;

/** What a line takes from the shelf. A part that is bought in is not on it. */
function takenBy(line: OrderLine, decision: LineDecision, book: BookIndex): { skuId: string; qty: number } | null {
  const { sku, qty } = goodsOn(line, decision, book);
  return sku && !decision.sourced && !isOff(line, decision) ? { skuId: sku.id, qty } : null;
}

function shelfOf({ lines }: Pick<EngineResult, "lines">, decisions: Decisions, book: BookIndex): Shelf {
  const shelf = emptyShelf();
  lines.forEach((line, i) => shelf.put(i + 1, takenBy(line, decisions[line.id] ?? {}, book)));
  return shelf;
}

/**
 * The terms for each line of an order by its place, from 1. Stock goes to the
 * lines in the order they stand, so whoever asks about one line needs these.
 */
export function contextsOf(result: Pick<EngineResult, "lines">, decisions: Decisions, ctx: OrderContext): (n: number) => OrderContext {
  const shelf = shelfOf(result, decisions, ctx.book);
  return (n) => ({ ...ctx, beside: { n, shelf } });
}

/** Whether nobody has to ask which item they mean. */
const isCertain = ({ match, issues }: OrderLine): boolean => match !== null && !issues.some(({ code }) => code === "low-confidence" || code === "no-match");

/**
 * What the item on this line is a substitute for. Only where it was certain what
 * they asked for, or a person had settled that before they took another one:
 * the answer to "which one?" is what they meant, and takes nobody's place.
 */
function substitutedOn(line: OrderLine, decision: LineDecision, sku: Sku, book: BookIndex): WorkingLine["substituted"] {
  const original = book.sku(decision.inPlaceOf ?? (isCertain(line) ? line.match!.skuId : null));
  const link = original && original.id !== sku.id ? original.subs.find(({ skuId }) => skuId === sku.id) : undefined;
  return link ? { ...link, inPlaceOf: original!.id } : null;
}

/** The best item to put in its place, out of what nobody else on the order asks for. */
function offerFor(sku: Sku, qty: number, { noSubs }: OrderLine, { book, branch, needByDays, beside }: OrderContext): SubstituteOffer | null {
  const freeOf = (id: string) => {
    const other = book.sku(id);
    return other ? leftOf(other, branch, beside?.shelf.others(id, beside.n)) : undefined;
  };
  const own = leftOf(sku, branch, beside?.shelf.before(sku.id, beside.n)?.qty);
  return substituteFor({ sku: own, qty, branch, needByDays, noSubs }, freeOf);
}

/** The code of a line that nothing fits, so that the quote says the same of both. It asks nothing, because somebody said so. */
const NOT_CARRIED: Issue = { code: "no-match", severity: "info", message: "We do not carry this." };

/**
 * Adds a person's choice to what was decided on a line. A count typed for one
 * item does not pass to another that is sold in another unit.
 */
export function decided(line: OrderLine, before: LineDecision | undefined, change: LineDecision, book: BookIndex): LineDecision {
  const after = applyChange(before, change);
  const [from, to] = [itemOn(line, before ?? {}, book), itemOn(line, after, book)];
  // Saying that it is the item we had takes nothing back that was agreed for it.
  if (from && from.id === to?.id && !before?.sourced && !after.sourced) return { ...before, ...change };
  if (before?.qty == null || "qty" in change) return after;
  return from && to && !countsAlike(line, from, to) ? { ...after, qty: undefined } : after;
}

/** One line as it stands. ctx is the one for this line, from contextsOf, wherever it is part of an order. */
export function workingLine(
  line: OrderLine,
  decision: LineDecision = {},
  ctx: OrderContext,
): WorkingLine {
  const sourced = decision.sourced ?? null;
  const { sku, qty, asked } = goodsOn(line, decision, ctx.book);

  const base = {
    id: line.id,
    source: line.source,
    qty,
    sourced,
    confidence: decision.notCarried ? 0 : (line.match?.confidence ?? 0),
    band: decision.notCarried ? ("none" as const) : line.band,
    removed: isOff(line, decision),
    leftOff: decision.removed == null ? (line.leftOff ?? null) : null,
  };
  const issues = decision.notCarried
    ? [NOT_CARRIED]
    : asked.issues.filter((issue) => !settled(issue, decision)).map((issue) => asSeen(issue, decision));

  if (!sku) {
    return {
      ...base,
      sku: null,
      unitPrice: 0,
      extended: 0,
      marginPct: 0,
      stock: null,
      price: null,
      substituted: null,
      offer: null,
      issues,
      ready: false,
      approved: false,
      recovered: 0,
    };
  }

  const taken = ctx.beside?.shelf.before(sku.id, ctx.beside.n);
  const stock: StockCheck = {
    ...checkStock({ sku: leftOf(sku, ctx.branch, taken?.qty), qty, branch: ctx.branch, needByDays: ctx.needByDays }),
    ...(taken && { taken }),
  };
  const substituted = substitutedOn(line, decision, sku, ctx.book);
  const price = checkPrice({
    sku,
    qty,
    tier: ctx.tier,
    rules: ctx.rules,
    requested: asked.requested,
    lastPaid: ctx.customer?.lastPaid[sku.id]?.price,
  });

  const unitPrice = decision.price == null ? price.offered : roundPrice(decision.price);
  const margin = marginPct(unitPrice, sku.cost);

  const shortage = stockIssue(sku, stock, decision);
  if (shortage) issues.push(shortage);
  const offer = { skuId: sku.id, uom: sku.uom, qty, cost: sku.cost, floorPrice: price.floorPrice, customerId: ctx.customer?.id ?? null, unitPrice };
  const thin = marginIssue(unitPrice, margin, price, decision.exception, offer);
  if (thin) issues.push(thin);
  const above = aboveIssue(price, qty, decision);
  if (above) issues.push(above);

  const wasShort = price.status === "below-floor" || price.status === "below-cost";
  const ready = !issues.some((issue) => issue.severity === "stop");
  return {
    ...base,
    sku,
    unitPrice,
    extended: roundCents(unitPrice * qty),
    marginPct: margin,
    stock,
    price,
    substituted,
    // One that stands in already is what we have. If that is short too, it ships late.
    offer: substituted || sourced || !needsStandIn(stock) ? null : offerFor(sku, qty, line, ctx),
    issues,
    ready,
    approved: ready && decision.approved === true,
    recovered: wasShort ? roundCents(Math.max(0, unitPrice - price.offered) * qty) : 0,
  };
}

/** Lines that would print on the quote. */
export const quotable = (lines: WorkingLine[]) => lines.filter((l) => l.sku && !l.removed);

export function orderTotals(
  lines: WorkingLine[],
  result: EngineResult,
  customer: Customer | null,
): OrderTotals {
  const sold = quotable(lines);
  const subtotal = roundCents(sold.reduce((sum, l) => sum + l.extended, 0));
  const cost = roundCents(sold.reduce((sum, l) => sum + (l.sku?.cost ?? 0) * l.qty, 0));
  const { delivery, rush } = result.header;
  const { freight, freightLabel, tax } = sold.length
    ? chargesOn(subtotal, { delivery, rush: rush != null }, customer)
    : { freight: 0, freightLabel: "", tax: 0 };
  return {
    lines: sold.length,
    subtotal,
    cost,
    marginPct: subtotal > 0 ? marginPct(subtotal, cost) : 0,
    freight,
    freightLabel,
    tax,
    total: roundCents(subtotal + freight + tax),
    recovered: roundCents(sold.reduce((sum, l) => sum + l.recovered, 0)),
  };
}

/** Flags that matter on this order: "PO required" goes quiet once there is a PO. */
export function accountNotices(
  result: EngineResult,
  customer: Customer | null,
  lines: WorkingLine[],
): AccountFlag[] {
  return (customer?.flags ?? []).filter((flag) => {
    if (flag.kind === "po-required") return !result.header.po;
    if (flag.kind === "ship-complete") return quotable(lines).some((l) => l.stock && l.stock.short > 0);
    return true;
  });
}

export function workingOrder(
  result: EngineResult,
  decisions: Decisions,
  ctx: OrderContext,
): WorkingOrder {
  const at = contextsOf(result, decisions, ctx);
  const lines = result.lines.map((line, i) => workingLine(line, decisions[line.id], at(i + 1)));
  return {
    customer: ctx.customer,
    tier: ctx.tier,
    branch: ctx.branch,
    lines,
    totals: orderTotals(lines, result, ctx.customer),
    notices: accountNotices(result, ctx.customer, lines),
  };
}

/** Taking what we offer in the place of an item that is short or late. */
export const insteadOf = (item: Sku, { skuId }: Pick<SubstituteOffer, "skuId">): LineDecision => ({ skuId, inPlaceOf: item.id });

/**
 * What picking an item says. Once nobody doubts which one they mean, the one we
 * offer for it takes its place. Anything else says what they meant.
 */
export const picked = ({ sku, offer, issues }: WorkingLine, skuId: string): LineDecision =>
  sku && offer?.skuId === skuId && !issues.some(({ code }) => code === "low-confidence") ? insteadOf(sku, offer) : { skuId, sourced: undefined };

/**
 * The decision we would make for this line: take the stand-in when stock falls
 * short, then bring the price back to where it clears the floor. Confidence
 * questions are left alone, because only a person can answer those.
 */
function recommendedDecision(line: OrderLine, decision: LineDecision, ctx: OrderContext): LineDecision {
  let next: LineDecision = { ...decision };
  let current = workingLine(line, next, ctx);
  // Nothing needs mending on a line they took back.
  if (!current.sku || current.leftOff) return next;

  if (current.stock && needsStandIn(current.stock) && !next.acceptShort && !next.sourced) {
    const { offer } = current;
    if (offer && !offer.blocked) next = { ...decided(line, next, insteadOf(current.sku, offer), ctx.book), price: next.price, exception: next.exception };
    else next.acceptShort = true;
    current = workingLine(line, next, ctx);
    // A stand-in that is itself short is quoted at its lead time.
    if (current.stock && needsStandIn(current.stock) && !next.acceptShort) next.acceptShort = true;
  }

  const underFloor = current.issues.some(
    (i) => i.severity === "stop" && (i.code === "below-floor" || i.code === "below-cost"),
  );
  if (underFloor && current.price) next.price = current.price.recommended;
  if (isPricedAbove(current)) next.price = current.price!.own;
  return next;
}

/** The decision we would make for one line of an order, after what the other lines take. */
export function recommendedFor(result: Pick<EngineResult, "lines">, decisions: Decisions, lineId: string, ctx: OrderContext): LineDecision {
  const at = result.lines.findIndex(({ id }) => id === lineId);
  return recommendedDecision(result.lines[at], decisions[lineId] ?? {}, contextsOf(result, decisions, ctx)(at + 1));
}

const stops = (line: WorkingLine, ...codes: Issue["code"][]) =>
  line.issues.some((i) => i.severity === "stop" && codes.includes(i.code));

/** What was read on a line and is not certain. A person says yes to it, or changes it. */
export const doubtsOn = ({ issues }: Pick<WorkingLine, "issues">): Issue[] =>
  issues.filter(({ code, severity }) => severity === "check" && code !== "above-price");

/** Their price is far above ours, and nobody has said which it is. */
export const isPricedAbove = ({ issues }: Pick<WorkingLine, "issues">): boolean => issues.some(({ code }) => code === "above-price");

/** "Yes, that is right": settles which item and how many. A price that is asked about as well is no part of that yes. */
export const confirmation = (line: WorkingLine): LineDecision => ({
  ...(isPricedAbove(line) ? { skuId: line.sku!.id } : { approved: true }),
  ...(doubtsOn(line).some(({ code }) => code !== "low-confidence" && code !== "look-again") ? { qty: line.qty } : null),
});

/** Lines the quote goes out without, because there is no item on them. */
export function withoutItem({ lines }: Pick<WorkingOrder, "lines">): WorkingLine[] {
  const sold = quotable(lines);
  return lines.filter((l) => !l.sku && !l.removed && !isAnswered(l, sold));
}

/** Somebody said that we do not carry it, so there is nothing left to source or to ask. */
export const isNotOurs = ({ sku, issues }: Pick<WorkingLine, "sku" | "issues">): boolean =>
  !sku && issues.some(({ code, severity }) => code === "no-match" && severity === "info");

const isWaiting = (line: WorkingLine) => stops(line, "awaiting-approval");
const hasFix = (line: WorkingLine) => !line.ready && !isWaiting(line);
const isAskedAgain = ({ issues }: WorkingLine) => issues.some(({ code }) => code === "look-again");
const isDoubtful = (line: WorkingLine) => stops(line, "low-confidence", "qty-unclear") || doubtsOn(line).length > 0 || isPricedAbove(line);

export function readiness(order: WorkingOrder): Readiness {
  const lines = quotable(order.lines);
  const without = withoutItem(order);
  const bare = without.filter((line) => !isNotOurs(line));
  const unclear = bare.filter(isUnclear);
  // "2 of these, see pic" is an order as soon as somebody finds out what it is.
  const open = lines.length > 0 ? lines.filter(isDoubtful) : unclear;
  // A line they took back waits for somebody who agrees or puts it back, and one that was decided on for whoever looks at it as it is now.
  const look = order.lines.filter((line) => line.leftOff !== null || open.includes(line) || (bare.includes(line) && isAskedAgain(line)));
  if (look.length > 0) return { kind: "look", lineIds: look.map((l) => l.id) };
  if (lines.length === 0) return { kind: "empty" };
  const waiting = lines.filter(isWaiting).map((l) => l.id);
  const fixes = lines.filter(hasFix);
  if (fixes.length > 0) return { kind: "fixes", count: fixes.length, waiting, without: without.map((l) => l.id) };
  if (waiting.length > 0) return { kind: "waiting", lineIds: waiting };
  if (bare.length === 0) return { kind: "ready" };
  return { kind: "partial", lineIds: bare.map((l) => l.id), toAsk: unclear.length };
}

/** Nobody has to look at anything first. */
export const canApprove = (state: Readiness): boolean =>
  state.kind === "ready" || state.kind === "partial" || (state.kind === "fixes" && state.waiting.length === 0);

/** Decides line by line, because what one line takes or gives up changes what is left for the next. */
function lineByLine(
  result: EngineResult,
  decisions: Decisions,
  ctx: OrderContext,
  decide: (line: OrderLine, decision: LineDecision, ctx: OrderContext) => LineDecision,
): Decisions {
  const shelf = shelfOf(result, decisions, ctx.book);
  return Object.fromEntries(
    result.lines.map((line, i) => {
      const decision = decide(line, decisions[line.id] ?? {}, { ...ctx, beside: { n: i + 1, shelf } });
      shelf.put(i + 1, takenBy(line, decision, ctx.book));
      return [line.id, decision];
    }),
  );
}

/** Accepts the open recommendations and nothing else. What a manager has to answer stays as it is. */
export function acceptFixes(result: EngineResult, decisions: Decisions, ctx: OrderContext): Decisions {
  const after = lineByLine(result, decisions, ctx, (line, decision, at) => {
    const now = workingLine(line, decision, at);
    return quotable([now]).some(hasFix) ? { ...recommendedDecision(line, decision, at), approved: true } : decision;
  });
  // A line nobody has touched stays that way.
  return Object.fromEntries(Object.entries({ ...decisions, ...after }).filter(([id, decision]) => id in decisions || Object.keys(decision).length > 0));
}

/** Accepts every open recommendation and signs off every line that can be sold. */
export const approveAll = (result: EngineResult, decisions: Decisions, ctx: OrderContext): Decisions =>
  lineByLine(result, decisions, ctx, (line, decision, at) =>
    isOff(line, decision) || !itemOn(line, decision, at.book) ? decision : { ...recommendedDecision(line, decision, at), approved: true },
  );

export function availabilityLabel(stock: StockCheck): string {
  const city = BRANCH_BY_ID[stock.branch].city;
  switch (stock.status) {
    case "in-stock":
      return `In stock, ${city}`;
    case "transfer":
      return `In stock, ships in ${plural(stock.etaDays, "day")}`;
    case "partial":
      return `${quantity(stock.network)} now, ${quantity(stock.short)} in ${plural(stock.etaDays, "day")}`;
    case "backorder":
      return `Ships in ${plural(stock.etaDays, "day")}`;
  }
}

/** What this price is above: the one they named, or the one they paid before. Their usual price only counts when it was too low. */
function heldAgainst({ unitPrice, recovered, price }: WorkingLine): PriceBasis | undefined {
  const { basis, offered } = price!;
  return recovered > 0 || (basis !== "tier" && unitPrice > offered) ? basis : undefined;
}

function toQuoteLine(
  line: WorkingLine,
  source: OrderLine,
  decision: LineDecision,
  ctx: OrderContext,
  position: number,
): QuoteLine {
  const sku = line.sku!;
  // Confirming our match by hand does not change that they named another maker's number.
  const asMatched = decision.skuId == null || decision.skuId === source.match?.skuId;
  const crossed = asMatched && !line.sourced ? source.crossedFrom : null;
  const { exception } = decision;
  const allowed = exception?.status === "approved" && outgrown(line, exception, ctx) === null ? exception : null;
  const original = ctx.book.sku(line.substituted?.inPlaceOf);
  const substitution: QuoteLine["substitution"] = original
    ? {
        kind: "stand-in",
        note: `In place of ${original.brand} ${original.mpn}. ${line.substituted!.note}`,
      }
    : crossed
      ? { kind: "cross-reference", note: `In place of ${crossed.brand} ${crossed.mpn}.` }
      : undefined;
  return {
    position,
    skuId: sku.id,
    mpn: sku.mpn,
    brand: sku.brand,
    description: sku.description,
    asWritten: source.source.text.trim(),
    qty: line.qty,
    uom: sku.uom,
    unitPrice: line.unitPrice,
    extended: line.extended,
    cost: sku.cost,
    marginPct: line.marginPct,
    recovered: line.recovered,
    recoveredFrom: heldAgainst(line),
    exception:
      allowed && line.unitPrice < line.price!.floorPrice
        ? { reason: allowed.reason, approvedBy: allowed.decidedBy! }
        : undefined,
    vendor: line.sourced?.vendor,
    floorPct: line.price!.floorPct,
    category: sku.category,
    availability: line.sourced
      ? `Special order, ${plural(sku.leadDays, "day")}`
      : availabilityLabel(line.stock!),
    substitution,
    compliance: sku.compliance,
  };
}

export interface FilingDetails {
  id: string;
  revision: number;
  doc: SourceDoc;
  approvedAt: Date;
  /** Name of the person approving. */
  by: string;
  seconds: number;
  touches: number;
  /** What had happened to the quote before this revision. */
  history?: QuoteEvent[];
}

/** Why something they asked for is not on the quote, as it is filed. The paper says it to them in full: see quote-sheet.ts. */
export type WhyNotQuoted = "You took this off" | "Left off at approval" | "Could not be read" | "Not clear which item" | "Not in our catalog, sourcing";

function whyNotQuoted(line: WorkingLine, { leftOff }: OrderLine): WhyNotQuoted {
  if (line.removed) return leftOff ? "You took this off" : "Left off at approval";
  if (noMatchOf(line) === "unread") return "Could not be read";
  return isUnclear(line) ? "Not clear which item" : "Not in our catalog, sourcing";
}

/** Freezes the working order into a quote. Later price or rule changes do not touch it. */
export function buildQuote(
  result: EngineResult,
  decisions: Decisions,
  ctx: OrderContext,
  { id, revision, doc, approvedAt, by, seconds, touches, history = [] }: FilingDetails,
): Quote {
  const order = workingOrder(result, decisions, ctx);
  const sold = quotable(order.lines);
  const sourceById = new Map(result.lines.map((l) => [l.id, l]));

  return {
    id,
    revision,
    rfqId: doc.origin === "rfq" ? doc.id : null,
    sourceTitle: doc.title,
    channel: doc.channel,
    receivedAt: doc.receivedAt,
    createdAt: approvedAt.toISOString(),
    validUntil: goodThrough(approvedAt).toISOString(),
    customer: {
      id: ctx.customer?.id ?? null,
      name: ctx.customer?.name ?? result.header.company ?? "Counter sale",
      address: ctx.customer?.address ?? [],
      terms: (ctx.customer ?? WITHOUT_ACCOUNT).terms,
      tier: ctx.tier,
    },
    contact: contactOf(result.header, doc),
    po: result.header.po?.value ?? null,
    job: result.header.job?.value ?? null,
    needBy: dayToMeet(result.header, approvedAt),
    rush: result.header.rush != null,
    delivery: result.header.delivery,
    shipTo: result.header.shipTo?.value,
    branch: ctx.branch,
    lines: sold.map((line, i) =>
      toQuoteLine(line, sourceById.get(line.id)!, decisions[line.id] ?? {}, ctx, i + 1),
    ),
    notQuoted: order.lines
      // What was added in our own words and taken off again, they never asked for.
      .filter((l) => (!l.sku || l.removed) && l.source.text !== "" && !(l.removed && isInOurWords(l)) && !isAnswered(l, sold))
      .map((l) => ({
        text: l.source.text.trim(),
        reason: whyNotQuoted(l, sourceById.get(l.id)!),
      })),
    notices: order.notices,
    totals: order.totals,
    approval: { by, seconds, touches },
    events: [
      ...history,
      { kind: revision > 1 ? "revised" : "approved", at: approvedAt.toISOString(), by },
    ],
  };
}
