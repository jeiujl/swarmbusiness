import { BRANCH_BY_ID, FREIGHT, QUOTE_VALID_DAYS } from "@/data/company";
import { isAnswered } from "@/lib/added-lines";
import { DEMO_BOOK, type BookIndex } from "@/lib/book";
import { count, daysBetween, money, percent, plural } from "@/lib/format";
import { isUnclear } from "@/lib/no-match";
import { checkPrice, marginPct, marginStatus, roundCents } from "@/lib/pricing";
import { checkStock, needsStandIn } from "@/lib/stock";
import type {
  AccountFlag,
  BranchId,
  Customer,
  EngineResult,
  Issue,
  LineDecision,
  MarginRules,
  OrderLine,
  OrderTotals,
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
    branch: customer?.branch ?? "RFD",
    needByDays: needBy ? daysBetween(receivedAt, needBy) : null,
    rules,
  };
}

/** Gives a sourced part the shape of a catalog item, so pricing and quoting treat it alike. */
export function sourcedSku(lineId: string, item: SourcedItem): Sku {
  return {
    id: `SPECIAL-${lineId}`,
    mpn: item.mpn,
    brand: item.brand,
    description: item.description,
    kind: "special order",
    category: item.category,
    attrs: {},
    uom: item.uom,
    cost: item.cost,
    list: item.cost,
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
    case "cross-referenced":
    case "unit-converted":
      return picked;
    default:
      return false;
  }
}

function stockIssue(stock: StockCheck, decision: LineDecision): Issue | null {
  if (decision.sourced || !needsStandIn(stock)) return null;
  const severity = decision.acceptShort ? "info" : "stop";
  if (stock.short > 0) {
    const have = stock.network > 0 ? `${count(stock.network)} on hand` : "None on hand";
    return {
      code: "short-stock",
      severity,
      message: `${have} across all branches, ${count(stock.short)} short. Vendor lead time is ${plural(stock.etaDays, "day")}.`,
    };
  }
  return {
    code: "late",
    severity,
    message: `Ready in ${plural(stock.etaDays, "day")}, after the date they need it.`,
  };
}

/** The manager's yes covers this price and anything above it, never less. */
const covered = (exception: PriceException | undefined, unitPrice: number): boolean =>
  exception?.status === "approved" &&
  unitPrice >= (exception.granted ?? exception.price) - 0.005;

function marginIssue(
  unitPrice: number,
  margin: number,
  price: PriceCheck,
  exception: PriceException | undefined,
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
      message: `${gap} ${exception.askedBy} asked a manager to approve ${money(unitPrice)}.`,
    };
  }
  if (exception && covered(exception, unitPrice)) {
    return {
      code: status,
      severity: "info",
      message: `${gap} Approved by ${exception.decidedBy}: ${exception.reason}`,
    };
  }
  const answer =
    exception?.status === "declined"
      ? ` Declined by ${exception.decidedBy}${exception.note ? `: ${exception.note}` : "."}`
      : "";
  return { code: status, severity: "stop", message: `${gap}${answer}` };
}

export function workingLine(
  line: OrderLine,
  decision: LineDecision = {},
  ctx: OrderContext,
): WorkingLine {
  const matched = ctx.book.sku(line.match?.skuId);
  const sourced = decision.sourced ?? null;
  const sku = sourced
    ? sourcedSku(line.id, sourced)
    : (ctx.book.sku(decision.skuId) ?? matched);
  const qty = decision.qty ?? line.qty;

  const base = {
    id: line.id,
    source: line.source,
    qty,
    sourced,
    confidence: line.match?.confidence ?? 0,
    band: line.band,
    removed: decision.removed === true,
  };
  const issues = line.issues.filter((issue) => !settled(issue, decision));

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
      issues,
      ready: false,
      approved: false,
      recovered: 0,
    };
  }

  const stock = checkStock({ sku, qty, branch: ctx.branch, needByDays: ctx.needByDays });
  const price = checkPrice({
    sku,
    qty,
    tier: ctx.tier,
    rules: ctx.rules,
    requested: line.requestedPrice,
    lastPaid: ctx.customer?.lastPaid[sku.id]?.price,
  });

  const unitPrice = decision.price ?? price.offered;
  const margin = marginPct(unitPrice, sku.cost);

  const shortage = stockIssue(stock, decision);
  if (shortage) issues.push(shortage);
  const thin = marginIssue(unitPrice, margin, price, decision.exception);
  if (thin) issues.push(thin);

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
    substituted:
      matched && sku.id !== matched.id
        ? (matched.subs.find((s) => s.skuId === sku.id) ?? null)
        : null,
    issues,
    ready,
    approved: ready && decision.approved === true,
    recovered: wasShort ? roundCents(Math.max(0, unitPrice - price.offered) * qty) : 0,
  };
}

function freightFor(subtotal: number, result: EngineResult): { freight: number; freightLabel: string } {
  if (result.header.delivery === "will-call") return { freight: 0, freightLabel: "Will call" };
  if (result.header.rush) return { freight: FREIGHT.rush, freightLabel: "Rush courier" };
  if (subtotal >= FREIGHT.freeOver) return { freight: 0, freightLabel: "Our truck, no charge" };
  return { freight: FREIGHT.truck, freightLabel: "Our truck" };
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
  const { freight, freightLabel } = sold.length
    ? freightFor(subtotal, result)
    : { freight: 0, freightLabel: "" };
  const { salesTax } = BRANCH_BY_ID[customer?.branch ?? "RFD"];
  const tax = customer?.taxExempt ? 0 : roundCents(subtotal * salesTax);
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
  const lines = result.lines.map((line) => workingLine(line, decisions[line.id], ctx));
  return {
    customer: ctx.customer,
    tier: ctx.tier,
    branch: ctx.branch,
    lines,
    totals: orderTotals(lines, result, ctx.customer),
    notices: accountNotices(result, ctx.customer, lines),
  };
}

/**
 * The decision we would make for this line: take the stand-in when stock falls
 * short, then bring the price back to where it clears the floor. Confidence
 * questions are left alone, because only a person can answer those.
 */
export function recommendedDecision(
  line: OrderLine,
  decision: LineDecision = {},
  ctx: OrderContext,
): LineDecision {
  const next: LineDecision = { ...decision };
  let current = workingLine(line, next, ctx);
  if (!current.sku) return next;

  if (current.stock && needsStandIn(current.stock) && !next.acceptShort && !next.sourced) {
    const offer = line.substitute;
    // The offer is for the item we matched, whether or not someone confirmed that match.
    const asMatched = next.skuId == null || next.skuId === line.match?.skuId;
    if (offer && !offer.blocked && asMatched) next.skuId = offer.skuId;
    else next.acceptShort = true;
    current = workingLine(line, next, ctx);
    // A stand-in that is itself short is quoted at its lead time.
    if (current.stock && needsStandIn(current.stock) && !next.acceptShort) next.acceptShort = true;
  }

  const underFloor = current.issues.some(
    (i) => i.severity === "stop" && (i.code === "below-floor" || i.code === "below-cost"),
  );
  if (underFloor && current.price) next.price = current.price.recommended;
  return next;
}

const stops = (line: WorkingLine, ...codes: Issue["code"][]) =>
  line.issues.some((i) => i.severity === "stop" && codes.includes(i.code));

/** Lines that have no item and still want an answer: to source, or to ask about. */
export function withoutItem({ lines }: Pick<WorkingOrder, "lines">): WorkingLine[] {
  const sold = quotable(lines);
  return lines.filter((l) => !l.sku && !l.removed && !isAnswered(l, sold));
}

export function readiness(order: WorkingOrder): Readiness {
  const lines = quotable(order.lines);
  const bare = withoutItem(order);
  const unclear = bare.filter(isUnclear);
  // "2 of these, see pic" is an order as soon as somebody finds out what it is.
  if (lines.length === 0 && unclear.length > 0) return { kind: "look", lineIds: unclear.map((l) => l.id) };
  if (lines.length === 0) return { kind: "empty" };
  const look = lines.filter((l) => stops(l, "low-confidence", "qty-unclear"));
  if (look.length > 0) return { kind: "look", lineIds: look.map((l) => l.id) };
  const waiting = lines.filter((l) => stops(l, "awaiting-approval"));
  if (waiting.length > 0) return { kind: "waiting", lineIds: waiting.map((l) => l.id) };
  const open = lines.filter((l) => !l.ready);
  if (open.length > 0) return { kind: "fixes", count: open.length };
  if (bare.length === 0) return { kind: "ready" };
  return { kind: "partial", lineIds: bare.map((l) => l.id), toAsk: unclear.length };
}

/** Nobody has to look at anything first. */
export const canApprove = ({ kind }: Readiness): boolean => kind === "ready" || kind === "partial" || kind === "fixes";

/** Accepts every open recommendation and signs off every line that can be sold. */
export function approveAll(
  result: EngineResult,
  decisions: Decisions,
  ctx: OrderContext,
): Decisions {
  return Object.fromEntries(
    result.lines.map((line) => {
      const decision = decisions[line.id] ?? {};
      if (decision.removed || !(decision.skuId ?? decision.sourced ?? line.match)) {
        return [line.id, decision];
      }
      return [line.id, { ...recommendedDecision(line, decision, ctx), approved: true }];
    }),
  );
}

export function availabilityLabel(stock: StockCheck): string {
  const city = BRANCH_BY_ID[stock.branch].city;
  switch (stock.status) {
    case "in-stock":
      return `In stock, ${city}`;
    case "transfer":
      return `In stock, ships in ${plural(stock.etaDays, "day")}`;
    case "partial":
      return `${stock.network} now, ${stock.short} in ${plural(stock.etaDays, "day")}`;
    case "backorder":
      return `Ships in ${plural(stock.etaDays, "day")}`;
  }
}

function toQuoteLine(
  line: WorkingLine,
  source: OrderLine,
  decision: LineDecision,
  ctx: OrderContext,
  position: number,
): QuoteLine {
  const sku = line.sku!;
  const original = ctx.book.sku(source.match?.skuId);
  // Confirming our match by hand does not change that they named another maker's number.
  const asMatched = decision.skuId == null || decision.skuId === original?.id;
  const crossed = asMatched && !line.sourced ? source.crossedFrom : null;
  const allowed = covered(decision.exception, line.unitPrice) ? decision.exception! : null;
  const substitution: QuoteLine["substitution"] = line.substituted
    ? {
        kind: "stand-in",
        note: `In place of ${original!.brand} ${original!.mpn}. ${line.substituted.note}`,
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
    recoveredFrom: line.recovered > 0 ? line.price!.basis : undefined,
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
  const validUntil = new Date(approvedAt);
  validUntil.setDate(validUntil.getDate() + QUOTE_VALID_DAYS);

  return {
    id,
    revision,
    rfqId: doc.origin === "rfq" ? doc.id : null,
    sourceTitle: doc.title,
    channel: doc.channel,
    receivedAt: doc.receivedAt,
    createdAt: approvedAt.toISOString(),
    validUntil: validUntil.toISOString(),
    customer: {
      id: ctx.customer?.id ?? null,
      name: ctx.customer?.name ?? "Counter sale",
      address: ctx.customer?.address ?? [],
      terms: ctx.customer?.terms ?? "Due on receipt",
      tier: ctx.tier,
    },
    contact: result.header.contact ?? doc.from?.name ?? null,
    po: result.header.po?.value ?? null,
    job: result.header.job?.value ?? null,
    needBy: result.header.needBy?.value ?? null,
    rush: result.header.rush != null,
    delivery: result.header.delivery,
    shipTo: result.header.shipTo?.value,
    branch: ctx.branch,
    lines: sold.map((line, i) =>
      toQuoteLine(line, sourceById.get(line.id)!, decisions[line.id] ?? {}, ctx, i + 1),
    ),
    notQuoted: order.lines
      // A line added by hand and taken off again was never in their words.
      .filter((l) => (!l.sku || l.removed) && l.source.text !== "" && !isAnswered(l, sold))
      .map((l) => ({
        text: l.source.text.trim(),
        reason: l.removed
          ? "Left off at approval"
          : isUnclear(l)
            ? "Not clear which item"
            : "Not in our catalog, sourcing",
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
