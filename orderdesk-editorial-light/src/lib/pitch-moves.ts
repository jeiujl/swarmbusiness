import { applyChange } from "@/lib/decisions";
import { orderContext, readiness, recommendedDecision, workingOrder, type Decisions } from "@/lib/order";
import type { Move } from "@/lib/pitch";
import { openOrder, type DeskState, type OpenOrder } from "@/lib/store";
import type { IssueCode, LineDecision, WorkingLine } from "@/lib/types";

/** What a move decides on an order, and how to tell what is still missing or already past. */

export const PRICE_STOPS: IssueCode[] = ["below-floor", "below-cost"];
export const STOCK_STOPS: IssueCode[] = ["short-stock", "late"];

/** Questions still open on a line. */
export const stops = (line: WorkingLine): IssueCode[] =>
  line.removed ? [] : line.issues.filter(({ severity }) => severity === "stop").map(({ code }) => code);

export const stopsOn = (line: WorkingLine, codes: IssueCode[]): boolean =>
  stops(line).some((code) => codes.includes(code));

/** What a move decides, line by line. Nothing when it was done already. */
export function decisionsFor(
  { result, work, ctx, order }: OpenOrder,
  move: Move,
): [lineId: string, LineDecision][] {
  const [verb, lineId] = move.split(" ");
  const hold = (line: WorkingLine): [string, LineDecision][] =>
    line.price ? [[line.id, { price: line.price.recommended, exception: undefined }]] : [];

  if (verb === "settle") {
    const state = readiness(order);
    const waiting = state.kind === "waiting" ? state.lineIds : state.kind === "fixes" ? state.waiting : [];
    if (waiting.length > 0) return order.lines.filter(({ id }) => waiting.includes(id)).flatMap(hold);
    if (state.kind !== "look") return [];
    return state.lineIds.map((id) => {
      const read = result.lines.find((line) => line.id === id)!;
      if (order.lines.find((line) => line.id === id)?.leftOff) return [id, { removed: true }];
      return [id, { ...recommendedDecision(read, work.decisions[id], ctx), approved: true }];
    });
  }

  const at = order.lines.findIndex(({ id }) => id === lineId);
  const line = order.lines[at];
  if (!line) return [];
  if (verb === "hold") return stopsOn(line, [...PRICE_STOPS, "awaiting-approval"]) ? hold(line) : [];
  const offer = result.lines[at].substitute;
  return verb === "swap" && offer && stopsOn(line, STOCK_STOPS) ? [[line.id, { skuId: offer.skuId }]] : [];
}

const withDecisions = (open: OpenOrder, decisions: Decisions): OpenOrder => {
  const order = workingOrder(open.result, decisions, open.ctx);
  return { ...open, work: { ...open.work, decisions }, order, readiness: readiness(order) };
};

/** The order as it would stand after these moves. Nothing is recorded. */
export const after = (open: OpenOrder, moves: Move[]): OpenOrder =>
  moves.reduce((now, move) => {
    const decisions = { ...now.work.decisions };
    for (const [id, change] of decisionsFor(now, move)) decisions[id] = applyChange(decisions[id], change);
    return withDecisions(now, decisions);
  }, open);

/** A request as it was read, before anybody decided anything. Browser only, like openOrder. */
export function untouched(state: DeskState, docId: string): OpenOrder | null {
  const work = { ...state.work };
  delete work[docId];
  const open = openOrder({ ...state, work }, docId);
  if (!open) return null;
  const { doc, result, ctx } = open;
  return withDecisions(
    { ...open, ctx: orderContext(result, doc.receivedAt, ctx.rules, result.header.customerId, ctx.book) },
    {},
  );
}

/** Something is settled already that these moves leave open, so the way there is from the start. */
export function isPast(state: DeskState, docId: string, moves: Move[]): boolean {
  const now = openOrder(state, docId);
  const fresh = untouched(state, docId);
  if (!now || !fresh) return false;
  if (now.work.approved) return !moves.includes("approve");
  return after(fresh, moves).order.lines.some((line, i) =>
    stops(line).some((code) => !stops(now.order.lines[i]).includes(code)),
  );
}
