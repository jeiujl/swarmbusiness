import { BRANCHES, PEOPLE, PERSON_BY_ID } from "@/data/company";
import { RFQS } from "@/data/rfqs";
import { asksOn } from "@/lib/asks";
import { nextStepLabel } from "@/lib/labels";
import { workingLine } from "@/lib/order";
import type { Move } from "@/lib/pitch";
import { after, PRICE_STOPS, STOCK_STOPS, stops, stopsOn, untouched } from "@/lib/pitch-moves";
import { openOrder, useDesk, type DeskState, type OpenOrder } from "@/lib/store";
import type { Channel, IssueCode, MatchMethod, OrderLine, Sku, WorkingLine } from "@/lib/types";

/**
 * What the scripts talk about, read from the desk: which sample shows a price
 * under the floor, which one has a substitute, and the figures on them. No figure
 * is written into a script by hand, so the words cannot disagree with the screen.
 */

/** A sample request, and what there is to say about it. */
export interface Part {
  docId: string;
  /** Whoever sent it: "Carla". */
  first: string;
  customer: string | null;
  channel: Channel;
  scan: boolean;
  lines: number;
  /** Lines nobody has to look at. */
  settled: number;
  /** Measured, for the whole request. */
  ms: number;
  /** The best example of something odd that was read right. */
  example: { lineId: string; n: number; typed: string; mpn: string; why: string } | null;
}

export interface PricePart extends Part {
  lineId: string;
  n: number;
  qty: number;
  item: Sku;
  asked: number;
  /** They named the price themselves. Otherwise it is what they paid last time. */
  named: boolean;
  cost: number;
  floorPrice: number;
  floorPct: number;
  held: number;
  kept: number;
}

export interface SwapPart extends Part {
  lineId: string;
  n: number;
  qty: number;
  item: Sku;
  instead: Sku;
  /** On hand in all branches together. */
  network: number;
  /** Short of the quantity, or enough of it but too late. */
  short: boolean;
  /** Days until the rest is here. */
  days: number;
}

export interface Cast {
  /** The one with the oddest spelling that was read right. */
  messy: Part | null;
  scan: Part | null;
  price: PricePart | null;
  swap: SwapPart | null;
  /** The order that is approved in front of them, and what the button says once the show has done its part. */
  final: { docId: string; moves: Move[]; button: string } | null;
  /** The rep whose desk it is: whoever has the first request of the show. */
  rep: { id: string; first: string };
  /** Who answers prices under the floor. */
  manager: { id: string; first: string };
  /** Some of those are waiting for an answer. */
  asks: boolean;
  catalog: { items: number; crossed: number; swaps: number; accounts: number };
  branches: number;
}

export const firstName = (name: string): string => name.trim().split(/\s+/)[0] ?? name;

/* ------------------------------------------------------------------ */
/* Finding the examples                                                */
/* ------------------------------------------------------------------ */

/** How surprising it is that this was read right. Zero is not worth showing. */
const SURPRISE: Record<MatchMethod, number> = {
  corrected: 5,
  alias: 4,
  "cross-reference": 3,
  description: 3,
  partial: 2,
  "part-number": 0,
  "house-number": 0,
};

/** Longer than this cannot be read out. */
const SAYABLE = 34;

/** The words that name the item, without the quantity and the price. */
function itemWords({ source: { start, text, parts } }: OrderLine): string {
  const words = parts.filter(({ kind }) => kind === "item").map((part) => text.slice(part.start - start, part.end - start));
  return (words.join(" ") || text).replace(/\s+/g, " ").trim();
}

function exampleIn({ result, ctx }: OpenOrder): Part["example"] {
  const found = result.lines.flatMap((line, i) => {
    const item = ctx.book.sku(line.match?.skuId);
    const typed = itemWords(line);
    const why = line.match?.evidence[0];
    if (!item || !why || line.band !== "high" || typed.length > SAYABLE) return [];
    const surprise = SURPRISE[line.match!.method];
    return surprise > 0 ? [{ surprise, lineId: line.id, n: i + 1, typed, mpn: item.mpn, why }] : [];
  });
  const best = found.sort((a, b) => b.surprise - a.surprise || a.n - b.n)[0];
  if (!best) return null;
  const { surprise, ...example } = best;
  return surprise > 0 ? example : null;
}

function partOf(open: OpenOrder): Part {
  const { doc, result, order } = open;
  return {
    docId: doc.id,
    first: firstName(result.header.contact ?? doc.from?.name ?? "The customer"),
    customer: order.customer?.name ?? null,
    channel: doc.channel,
    scan: doc.attachment?.kind === "scan",
    lines: result.lines.length,
    settled: order.lines.filter((line) => line.ready).length,
    ms: result.ms,
    example: exampleIn(open),
  };
}

/** Its one open question is this, so the workbench shows it. */
const asksOnly = (line: WorkingLine, codes: IssueCode[]): boolean => {
  const open = stops(line);
  return open.length > 0 && open.every((code) => codes.includes(code));
};

/** The price that would have cost the most. One the buyer named makes the better story. */
function priceIn(open: OpenOrder): PricePart | null {
  const found = open.order.lines
    .map((line, i) => ({ line, n: i + 1 }))
    .filter(({ line }) => line.price !== null && asksOnly(line, PRICE_STOPS))
    .sort(
      (a, b) =>
        Number(b.line.price!.basis === "requested") - Number(a.line.price!.basis === "requested") ||
        b.line.price!.exposure - a.line.price!.exposure,
    )[0];
  if (!found) return null;
  const { line, n } = found;
  const price = line.price!;
  return {
    ...partOf(open),
    lineId: line.id,
    n,
    qty: line.qty,
    item: line.sku!,
    asked: price.offered,
    named: price.basis === "requested",
    cost: price.cost,
    floorPrice: price.floorPrice,
    floorPct: price.floorPct,
    held: price.recommended,
    kept: price.exposure,
  };
}

/** An item we are short of, with a substitute that is on the shelf. */
function swapIn(open: OpenOrder): SwapPart | null {
  const { order, result, ctx } = open;
  for (const [i, line] of order.lines.entries()) {
    const read = result.lines[i];
    const offer = read.substitute;
    if (!offer || offer.blocked || !asksOnly(line, STOCK_STOPS)) continue;
    const swapped = workingLine(read, { skuId: offer.skuId }, ctx);
    if (!swapped.stock || stopsOn(swapped, STOCK_STOPS)) continue;
    const { network, short, etaDays } = line.stock!;
    return {
      ...partOf(open),
      lineId: line.id,
      n: i + 1,
      qty: line.qty,
      item: line.sku!,
      instead: swapped.sku!,
      network,
      short: short > 0,
      days: etaDays,
    };
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* The cast                                                            */
/* ------------------------------------------------------------------ */

/**
 * Picks the requests for the show and the figures on them. Reads every open
 * request, so call it once. Browser only, like openOrder.
 */
export function castFrom(state: DeskState = useDesk.getState()): Cast {
  const samples = RFQS.filter((rfq) => rfq.sample)
    .sort((a, b) => a.sample!.order - b.sample!.order)
    .flatMap((rfq) => untouched(state, rfq.id) ?? []);
  const parts = samples.map(partOf);

  // One request that shows both saves a change of subject in the middle.
  const prices = samples.flatMap((open) => priceIn(open) ?? []);
  const swaps = samples.flatMap((open) => swapIn(open) ?? []);
  const both = prices.find(({ docId }) => swaps.some((swap) => swap.docId === docId));
  const price = both ?? prices.sort((a, b) => Number(b.named) - Number(a.named) || b.kept - a.kept)[0] ?? null;
  const swap = swaps.find(({ docId }) => docId === price?.docId) ?? swaps[0] ?? null;

  const last = swap ?? price ?? parts[0] ?? null;
  const moves: Move[] = [
    ...(price && price.docId === last?.docId ? [`hold ${price.lineId}` as const] : []),
    ...(swap && swap.docId === last?.docId ? [`swap ${swap.lineId}` as const] : []),
    "settle",
  ];
  const lastOpen = samples.find(({ doc }) => doc.id === last?.docId);
  const ready = lastOpen ? after(lastOpen, moves) : null;

  const first = RFQS.find((rfq) => rfq.id === (price ?? last)?.docId);
  const rep = PERSON_BY_ID[first?.owner ?? ""] ?? PEOPLE[0];
  const manager = PEOPLE.find(({ role }) => role === "manager") ?? PEOPLE[0];
  const asked = RFQS.filter(({ id, asks }) => asks || state.work[id]);
  const { skus, customers } = state.book;
  const total = (of: (sku: Sku) => unknown[]) => skus.reduce((sum, sku) => sum + of(sku).length, 0);

  return {
    messy: parts.find(({ example, scan }) => example !== null && !scan) ?? parts[0] ?? null,
    scan: parts.find(({ scan }) => scan) ?? null,
    price,
    swap,
    final: ready ? { docId: ready.doc.id, moves, button: nextStepLabel(ready.readiness, ready.order) } : null,
    rep: { id: rep.id, first: firstName(rep.name) },
    manager: { id: manager.id, first: firstName(manager.name) },
    asks: asked
      .flatMap(({ id }) => openOrder(state, id) ?? [])
      .some((open) => asksOn(open).some(({ exception }) => exception.status === "waiting")),
    catalog: {
      items: skus.length,
      crossed: total((sku) => sku.replaces),
      swaps: total((sku) => sku.subs),
      accounts: customers.length,
    },
    branches: BRANCHES.length,
  };
}
