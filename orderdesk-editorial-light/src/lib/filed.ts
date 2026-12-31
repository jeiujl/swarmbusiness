import type { OpenOrder } from "@/lib/desk";
import { readiness } from "@/lib/order";
import { checkPrice, heldAgainst, marginStatus, priceForMargin } from "@/lib/pricing";
import { checkStock } from "@/lib/stock";
import type { Quote, QuoteLine, Sku, WorkingLine } from "@/lib/types";

/**
 * An approved order as it was filed. Its item, count, price and totals come
 * from the quote, so no new price list, floor or reading of the request can
 * change what is on it.
 */

/** The item as it stands on the quote, with the rest of its record when we still have one. */
function itemOf(filed: QuoteLine, today: Sku | null): Sku {
  const { skuId, mpn, brand, description, uom, cost, category, compliance } = filed;
  return {
    kind: "",
    attrs: {},
    list: cost,
    stock: { RFD: 0, MSN: 0, DBQ: 0 },
    leadDays: 0,
    aliases: [],
    subs: [],
    replaces: [],
    ...today,
    id: skuId,
    mpn,
    brand,
    description,
    uom,
    cost,
    category: category ?? today?.category ?? "mro",
    compliance,
  };
}

function lineAsFiled(line: WorkingLine, filed: QuoteLine, { ctx }: OpenOrder): WorkingLine {
  const { qty, unitPrice, extended, marginPct, recovered, recoveredFrom, cost } = filed;
  const known = line.sku?.id === filed.skuId ? line.sku : ctx.book.sku(filed.skuId);
  const sku = itemOf(filed, known);
  const check = checkPrice({ sku, qty, tier: ctx.tier, rules: ctx.rules, requested: heldAgainst(filed) });
  const floorPct = filed.floorPct ?? check.floorPct;
  return {
    ...line,
    sku,
    qty,
    unitPrice,
    extended,
    marginPct,
    recovered,
    price: {
      ...check,
      basis: recoveredFrom ?? line.price?.basis ?? "tier",
      cost,
      floorPct,
      floorPrice: priceForMargin(cost, floorPct),
      status: marginStatus(check.marginPct, floorPct),
    },
    stock: known && line.stock ? line.stock : checkStock({ sku, qty, branch: ctx.branch, needByDays: ctx.needByDays }),
    // What was open is settled, and what is worth knowing about a price belongs to that day.
    issues: line.issues.filter(({ code, severity }) => severity !== "stop" && code !== "near-floor" && code !== "below-floor" && code !== "below-cost"),
    ready: true,
    approved: true,
  };
}

/** Something was found for these words since. The quote went out without it. */
const leftOpen = (line: WorkingLine): WorkingLine =>
  line.sku && !line.removed ? { ...line, sku: null, price: null, stock: null, unitPrice: 0, extended: 0, marginPct: 0, recovered: 0, ready: false, approved: false } : line;

function filedNow(open: OpenOrder, quote: Quote): OpenOrder {
  const { order, work } = open;
  const signed = order.lines.filter(({ id }) => work.decisions[id]?.approved && !work.decisions[id].removed);
  const alike =
    signed.length === quote.lines.length &&
    signed.every((line, i) => line.source.text.trim() === quote.lines[i].asWritten || line.sku?.id === quote.lines[i].skuId);
  if (!alike) {
    const filedNote = `These lines may not be as filed. Quote ${quote.id} has them as they went out.`;
    return { ...open, order: { ...order, totals: quote.totals }, filedNote };
  }
  const filedAs = new Map(signed.map(({ id }, i) => [id, quote.lines[i]]));
  const lines = order.lines.map((line) => {
    const filed = filedAs.get(line.id);
    return filed ? lineAsFiled(line, filed, open) : leftOpen(line);
  });
  const asFiled = { ...order, lines, totals: quote.totals, notices: quote.notices };
  return { ...open, order: asFiled, readiness: readiness(asFiled) };
}

const known = new WeakMap<OpenOrder, { quote: Quote; open: OpenOrder }>();

/** The same object until the order or its quote changes. */
export function asFiled(open: OpenOrder, quote: Quote | null): OpenOrder {
  if (!quote) return open;
  const last = known.get(open);
  if (last?.quote === quote) return last.open;
  const filed = filedNow(open, quote);
  known.set(open, { quote, open: filed });
  return filed;
}
