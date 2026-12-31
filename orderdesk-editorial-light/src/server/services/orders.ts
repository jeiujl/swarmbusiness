import { and, eq, inArray, isNull } from "drizzle-orm";
import { indexBook } from "@/lib/book";
import {
  answeredDecision,
  applyChange,
  askedException,
  type Answer,
  type Ask,
} from "@/lib/decisions";
import { spend } from "@/lib/desk";
import { runEngine } from "@/lib/engine";
import { nextStepLabel } from "@/lib/labels";
import {
  approveAll,
  buildQuote,
  canApprove,
  orderContext,
  readiness,
  recommendedDecision,
  workingOrder,
  type Decisions,
  type OrderContext,
} from "@/lib/order";
import type {
  EngineResult,
  LineDecision,
  OrderLine,
  PriceException,
  Quote,
  Readiness,
  SourceDoc,
  WorkingOrder,
} from "@/lib/types";
import { documentFromRow, documentToRow, exceptionFromRow, exceptionToRow } from "@/server/db/map";
import {
  documents,
  inboundMessages,
  orders,
  priceExceptions,
  quotes,
  type OrderSnapshot,
} from "@/server/db/schema";
import { requireManager } from "@/server/http/auth";
import { ApiProblem, notFound } from "@/server/http/problem";
import { newId } from "@/server/ids";
import type { DeskBook } from "@/server/services/book";
import type { Desk } from "@/server/services/desk";
import { fileQuote, nextQuoteId, readQuote } from "@/server/services/quotes";

/**
 * Orders on the server: load one, put the desk's rules from src/lib to work on
 * it, and save what changed. The rules themselves are not in here.
 */

type OrderRow = typeof orders.$inferSelect;
type MessageRow = typeof inboundMessages.$inferSelect;

/** Stands in for a file name where it was the text of a message that could not all be read. */
export const WHOLE_MESSAGE = "The message itself";

export interface StoredException {
  id: string;
  lineId: string;
  exception: PriceException;
}

export interface StoredOrder {
  row: OrderRow;
  doc: SourceDoc;
  /** The mail it came in with. */
  message: MessageRow | null;
  quoteId: string | null;
  result: EngineResult;
  decisions: Decisions;
  exceptions: StoredException[];
  ctx: OrderContext;
  order: WorkingOrder;
  readiness: Readiness;
  nextStep: string;
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

/** Where an order stands once nobody has to do anything about it any more. */
export const ENDED = { approved: "Approved", closed: "Closed" } as const;

const read = (
  doc: SourceDoc,
  customerId: string | null | undefined,
  { book, rules }: DeskBook,
): EngineResult =>
  runEngine(
    { text: doc.text, from: doc.from, subject: doc.title, receivedAt: doc.receivedAt, customerId, rules },
    book,
  );

/** Puts the parts of an order together: from the catalog while open, from its snapshot once approved. */
async function assemble(
  { caller, desk }: Pick<Desk, "caller" | "desk">,
  { row, doc, message, quoteId }: Pick<StoredOrder, "row" | "doc" | "message" | "quoteId">,
  exceptions: StoredException[],
): Promise<StoredOrder> {
  const using: DeskBook = row.snapshot
    ? { book: indexBook(row.snapshot.book), rules: row.snapshot.rules }
    : await desk();
  const chosen = row.customerChosen ? row.customerId : undefined;
  const current = row.status === "approved" || row.deskVersion === caller.organization.deskVersion;
  const result = current ? row.result : read(doc, chosen, using);
  const customerId = chosen === undefined ? result.header.customerId : chosen;

  const decisions: Decisions = { ...row.decisions };
  for (const { lineId, exception } of exceptions) {
    decisions[lineId] = { ...decisions[lineId], exception };
  }
  for (const [lineId, { skuId }] of Object.entries(decisions)) {
    // Somebody picked an item that has left the catalog since. What was agreed for it goes too.
    if (skuId && !using.book.sku(skuId)) decisions[lineId] = applyChange(decisions[lineId], { skuId: undefined });
  }
  const ctx = orderContext(result, doc.receivedAt, using.rules, customerId, using.book);
  const order = workingOrder(result, decisions, ctx);
  const state = readiness(order);
  return {
    row,
    doc,
    message,
    quoteId,
    result,
    decisions,
    exceptions,
    ctx,
    order,
    readiness: state,
    nextStep: row.status === "open" ? nextStepLabel(state, order) : ENDED[row.status],
  };
}

/** Several orders of one organization, in the order of the ids given. */
export async function readOrders(
  desk: Pick<Desk, "db" | "caller" | "desk">,
  orderIds: string[],
): Promise<StoredOrder[]> {
  if (orderIds.length === 0) return [];
  const { db, caller } = desk;
  const organizationId = caller.organization.id;
  const [rows, exceptions] = await Promise.all([
    db
      .select({ order: orders, document: documents, message: inboundMessages, quoteId: quotes.id })
      .from(orders)
      .innerJoin(
        documents,
        and(eq(documents.organizationId, orders.organizationId), eq(documents.id, orders.documentId)),
      )
      .leftJoin(
        inboundMessages,
        and(
          eq(inboundMessages.organizationId, documents.organizationId),
          eq(inboundMessages.id, documents.messageId),
        ),
      )
      .leftJoin(
        quotes,
        and(eq(quotes.organizationId, orders.organizationId), eq(quotes.orderId, orders.id)),
      )
      .where(and(eq(orders.organizationId, organizationId), inArray(orders.id, orderIds))),
    db
      .select()
      .from(priceExceptions)
      .where(
        and(
          eq(priceExceptions.organizationId, organizationId),
          inArray(priceExceptions.orderId, orderIds),
          isNull(priceExceptions.supersededAt),
        ),
      ),
  ]);
  const byId = new Map(rows.map((row) => [row.order.id, row]));
  return Promise.all(
    orderIds.flatMap((id) => {
      const found = byId.get(id);
      if (!found) return [];
      const own = exceptions
        .filter((e) => e.orderId === id)
        .map((e) => ({ id: e.id, lineId: e.lineId, exception: exceptionFromRow(e) }));
      const { order: row, document, message, quoteId } = found;
      return [assemble(desk, { row, doc: documentFromRow(document), message, quoteId }, own)];
    }),
  );
}

export async function readOrder(
  desk: Pick<Desk, "db" | "caller" | "desk">,
  orderId: string,
): Promise<StoredOrder> {
  const [order] = await readOrders(desk, [orderId]);
  if (!order) throw notFound("order");
  return order;
}

/** What a person should know before answering a request that came by mail, in whole sentences. */
export function warningsOn({ row, message }: Pick<StoredOrder, "row" | "message">): string[] {
  if (!message) return [];
  const { senderVerified, unread } = message;
  const recognized = row.customerId !== null && !row.customerChosen;
  return [
    ...(senderVerified === false
      ? ["The sender's domain says it did not send this. Check with them before you answer."]
      : []),
    ...(senderVerified === null && recognized
      ? ["Nobody vouches for the sender's address. Make sure it is them before you quote this account's prices."]
      : []),
    ...unread.map(({ filename, reason }) =>
      filename === WHOLE_MESSAGE ? `Part of the message is missing. ${reason}` : `${filename} was not read. ${reason}`,
    ),
  ];
}

/**
 * The order, held until the transaction ends, so that two people deciding at the
 * same moment take turns and neither overwrites the other.
 */
async function holdOrder(desk: Desk, orderId: string): Promise<StoredOrder> {
  const [held] = await desk.db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.organizationId, desk.caller.organization.id), eq(orders.id, orderId)))
    .for("update");
  if (!held) throw notFound("order");
  return readOrder(desk, orderId);
}

async function holdOpenOrder(desk: Desk, orderId: string): Promise<StoredOrder> {
  const order = await holdOrder(desk, orderId);
  if (order.row.status === "approved") {
    throw new ApiProblem("order-approved", `This order was approved as ${order.quoteId}.`, {
      extra: { quoteId: order.quoteId },
    });
  }
  if (order.row.status === "closed") {
    throw new ApiProblem("order-closed", `${order.row.closedBy} closed this order: ${order.row.closedReason}`);
  }
  return order;
}

function lineOf(order: StoredOrder, lineId: string): OrderLine {
  const line = order.result.lines.find((l) => l.id === lineId);
  if (line) return line;
  const known = order.result.lines.map((l) => l.id).join(", ");
  throw new ApiProblem(
    "not-found",
    known ? `This order has no line ${lineId}. It has ${known}.` : "This order has no lines.",
  );
}

/* ------------------------------------------------------------------ */
/* Writing                                                             */
/* ------------------------------------------------------------------ */

/** Files a document and the engine's first reading of it. */
export async function fileDocument(
  desk: Desk,
  doc: SourceDoc,
  { messageId = null, customerId }: { messageId?: string | null; customerId?: string | null } = {},
): Promise<StoredOrder> {
  const organizationId = desk.caller.organization.id;
  const using = await desk.desk();
  const result = read(doc, customerId, using);
  await desk.db.insert(documents).values(documentToRow(organizationId, doc, messageId));
  const orderId = newId("ord");
  await desk.db.insert(orders).values({
    organizationId,
    id: orderId,
    documentId: doc.id,
    customerId: result.header.customerId,
    customerChosen: customerId !== undefined,
    result,
    deskVersion: desk.caller.organization.deskVersion,
    createdAt: desk.now,
    updatedAt: desk.now,
  });
  await desk.audit("document.received", doc.id, {
    orderId,
    channel: doc.channel,
    lines: result.lines.length,
  });
  return readOrder(desk, orderId);
}

/** Exceptions have a table of their own, so that every ask and answer is kept. */
const withoutExceptions = (decisions: Decisions): OrderRow["decisions"] =>
  Object.fromEntries(
    Object.entries(decisions).map(([lineId, { exception: _, ...decision }]) => [lineId, decision]),
  );

interface Saved {
  decisions?: Decisions;
  customer?: { id: string | null; chosen: boolean };
  /** Waiting for a manager is not time anyone spent on the order. */
  countTime?: boolean;
}

/** Saves a change to an open order, along with the attention it took. */
async function saveOrder(
  desk: Desk,
  before: StoredOrder,
  { decisions = before.decisions, customer, countTime = true }: Saved,
): Promise<StoredOrder> {
  const { row, doc } = before;
  const own = and(
    eq(orders.organizationId, row.organizationId),
    eq(orders.id, row.id),
  );
  const clock = { seconds: row.seconds, activeAt: row.activeAt?.getTime() ?? 0 };
  const spent = countTime ? spend(clock, desk.now.getTime()) : clock;
  const { id: customerId, chosen } = customer ?? {
    id: row.customerId,
    chosen: row.customerChosen,
  };
  // Another account can mean other prices and other substitutes, so it is read again.
  const result = customer
    ? read(doc, chosen ? customerId : undefined, await desk.desk())
    : before.result;

  await desk.db
    .update(orders)
    .set({
      decisions: withoutExceptions(decisions),
      customerId: chosen ? customerId : result.header.customerId,
      customerChosen: chosen,
      result,
      deskVersion: desk.caller.organization.deskVersion,
      seconds: spent.seconds,
      activeAt: spent.activeAt ? new Date(spent.activeAt) : null,
      touches: row.touches + 1,
      updatedAt: desk.now,
    })
    .where(own);

  // An exception belongs to one item at one price. Once the line no longer has
  // it, the old one is kept as history.
  const dropped = before.exceptions.filter((e) => !decisions[e.lineId]?.exception).map((e) => e.id);
  if (dropped.length > 0) await supersede(desk, dropped);
  return readOrder(desk, row.id);
}

async function supersede({ db, now, caller: by }: Desk, exceptionIds: string[]): Promise<void> {
  await db
    .update(priceExceptions)
    .set({ supersededAt: now })
    .where(
      and(
        eq(priceExceptions.organizationId, by.organization.id),
        inArray(priceExceptions.id, exceptionIds),
      ),
    );
}

export async function changeAccount(
  desk: Desk,
  orderId: string,
  customerId: string | null | undefined,
): Promise<StoredOrder> {
  const before = await holdOpenOrder(desk, orderId);
  if (customerId && !(await desk.desk()).book.customer(customerId)) {
    throw new ApiProblem("validation-failed", `There is no account ${customerId}.`, {
      errors: [{ path: "customerId", message: "Is not one of your accounts" }],
    });
  }
  const after = await saveOrder(desk, before, {
    customer: { id: customerId ?? null, chosen: customerId !== undefined },
  });
  await desk.audit("order.account-changed", orderId, {
    from: before.order.customer?.id ?? null,
    to: after.order.customer?.id ?? null,
  });
  return after;
}

/** A change to one line. A field that is there but undefined takes that decision back. */
export async function decideLine(
  desk: Desk,
  orderId: string,
  lineId: string,
  given: Omit<LineDecision, "exception">,
): Promise<StoredOrder> {
  // An item from the catalog takes the place of a part to be bought in, and the other way round.
  const change = {
    ...(given.skuId && { sourced: undefined }),
    ...(given.sourced && { skuId: undefined }),
    ...given,
  };
  const before = await holdOpenOrder(desk, orderId);
  lineOf(before, lineId);
  if (change.skuId && !before.ctx.book.sku(change.skuId)) {
    throw new ApiProblem("validation-failed", `There is no item ${change.skuId}.`, {
      errors: [{ path: "skuId", message: "Is not in your catalog" }],
    });
  }
  const after = await saveOrder(desk, before, {
    decisions: {
      ...before.decisions,
      [lineId]: applyChange(before.decisions[lineId], change),
    },
  });
  await desk.audit("order.line-changed", orderId, {
    lineId,
    fields: Object.keys(given),
    // There is no other source for this figure than whoever made the change.
    ...(given.sourced && { costEntered: given.sourced.cost }),
  });
  return after;
}

/** Takes the recommended fix for whatever is open on the line and signs it off. */
export async function acceptLine(desk: Desk, orderId: string, lineId: string): Promise<StoredOrder> {
  const before = await holdOpenOrder(desk, orderId);
  const line = lineOf(before, lineId);
  if (!before.order.lines.find((l) => l.id === lineId)!.sku) {
    throw new ApiProblem("validation-failed", "This line has no item, so there is nothing to accept.", {
      errors: [{ path: "lineId", message: "Pick an item for the line first" }],
    });
  }
  const decision = recommendedDecision(line, before.decisions[lineId], before.ctx);
  const after = await saveOrder(desk, before, {
    decisions: { ...before.decisions, [lineId]: { ...decision, approved: true } },
  });
  await desk.audit("order.line-accepted", orderId, { lineId });
  return after;
}

/* ------------------------------------------------------------------ */
/* Price exceptions                                                    */
/* ------------------------------------------------------------------ */

export async function askForPrice(
  desk: Desk,
  orderId: string,
  lineId: string,
  ask: Ask,
): Promise<{ order: StoredOrder; exceptionId: string }> {
  const before = await holdOpenOrder(desk, orderId);
  lineOf(before, lineId);
  const line = before.order.lines.find((l) => l.id === lineId)!;
  if (!line.sku || !line.price) {
    throw new ApiProblem("validation-failed", "This line has no item yet, so it has no price either.", {
      errors: [{ path: "lineId", message: "Pick an item for the line first" }],
    });
  }
  if (ask.price >= line.price.floorPrice) {
    throw new ApiProblem(
      "exception-not-needed",
      `The floor for this line is $${line.price.floorPrice.toFixed(2)}.`,
      { extra: { floorPrice: line.price.floorPrice } },
    );
  }

  const by = { name: desk.caller.by, role: desk.caller.person?.role ?? ("rep" as const) };
  const exception = askedException(by, ask, desk.now.toISOString());
  const earlier = before.exceptions.filter((e) => e.lineId === lineId).map((e) => e.id);
  if (earlier.length > 0) await supersede(desk, earlier);
  const id = newId("exc");
  await desk.db
    .insert(priceExceptions)
    .values(exceptionToRow(desk.caller.organization.id, id, orderId, lineId, exception));

  const order = await saveOrder(
    desk,
    { ...before, exceptions: before.exceptions.filter((e) => e.lineId !== lineId) },
    {
      decisions: {
        ...before.decisions,
        [lineId]: applyChange(before.decisions[lineId], { price: ask.price, exception }),
      },
    },
  );
  await desk.audit("exception.asked", id, { orderId, lineId, price: ask.price, status: exception.status });
  return { order, exceptionId: id };
}

export async function answerPrice(
  desk: Desk,
  exceptionId: string,
  answer: Answer,
): Promise<StoredOrder> {
  const manager = requireManager(desk.caller);
  const organizationId = desk.caller.organization.id;
  const mine = and(
    eq(priceExceptions.organizationId, organizationId),
    eq(priceExceptions.id, exceptionId),
  );
  const [asked] = await desk.db.select().from(priceExceptions).where(mine);
  if (!asked) throw notFound("price exception");

  const before = await holdOpenOrder(desk, asked.orderId);
  // Read again now that the order is held: someone may have answered in the meantime.
  const [now] = await desk.db.select().from(priceExceptions).where(mine);
  if (now.status !== "waiting" || now.supersededAt) {
    throw new ApiProblem(
      "exception-answered",
      now.supersededAt
        ? "The line has changed since, and this ask no longer stands."
        : `${now.decidedBy} ${now.status} it already.`,
    );
  }

  const decision = answeredDecision(
    { ...before.decisions[now.lineId], exception: exceptionFromRow(now) },
    answer,
    manager.name,
    desk.now.toISOString(),
  );
  await desk.db
    .update(priceExceptions)
    .set(exceptionToRow(organizationId, exceptionId, asked.orderId, now.lineId, decision.exception!))
    .where(mine);
  const after = await saveOrder(desk, before, {
    decisions: { ...before.decisions, [now.lineId]: decision },
    countTime: false,
  });
  await desk.audit(answer.approved ? "exception.approved" : "exception.declined", exceptionId, {
    orderId: asked.orderId,
    lineId: now.lineId,
    price: now.price,
    granted: answer.granted,
  });
  return after;
}

/* ------------------------------------------------------------------ */
/* Filing                                                              */
/* ------------------------------------------------------------------ */

/** What an approved order was worked out from, so it reads the same forever after. */
function snapshotOf({ ctx, result, order }: StoredOrder, decisions: Decisions): OrderSnapshot {
  const used = new Set(
    result.lines.flatMap((line) => [line.match?.skuId, decisions[line.id]?.skuId ?? undefined]),
  );
  return {
    book: {
      version: ctx.book.version,
      skus: ctx.book.skus.filter((sku) => used.has(sku.id)),
      customers: order.customer ? [order.customer] : [],
    },
    rules: ctx.rules,
  };
}

/** Accepts every open recommendation and files the quote, or says what still needs a person. */
export async function approveOrder(
  desk: Desk,
  orderId: string,
): Promise<{ quote: Quote; order: StoredOrder }> {
  const before = await holdOpenOrder(desk, orderId);
  const { row, doc, result, ctx } = before;
  if (!canApprove(before.readiness)) {
    throw new ApiProblem("order-not-ready", `${before.nextStep}.`, {
      extra: { readiness: before.readiness, nextStep: before.nextStep },
    });
  }

  const signed = approveAll(result, before.decisions, ctx);
  const organizationId = desk.caller.organization.id;
  const earlier = before.quoteId ? await readQuote(desk.db, organizationId, before.quoteId) : null;
  const clock = spend({ seconds: row.seconds, activeAt: row.activeAt?.getTime() ?? 0 }, desk.now.getTime());
  const quote = buildQuote(result, signed, ctx, {
    id: earlier?.quote.id ?? (await nextQuoteId(desk.db, organizationId)),
    revision: (earlier?.quote.revision ?? 0) + 1,
    doc,
    approvedAt: desk.now,
    by: desk.caller.by,
    seconds: Math.round(clock.seconds),
    touches: row.touches + 1,
    history: earlier?.quote.events,
  });
  // The contractor is told to ask for this person. When a program approves, the quote names the branch instead.
  if (!desk.caller.person) quote.approval.by = "";
  await fileQuote(desk.db, organizationId, quote, { orderId, eventsOnFile: earlier?.quote.events.length ?? 0 });

  await desk.db
    .update(orders)
    .set({
      status: "approved",
      decisions: withoutExceptions(signed),
      result,
      deskVersion: desk.caller.organization.deskVersion,
      snapshot: snapshotOf(before, signed),
      seconds: clock.seconds,
      activeAt: desk.now,
      touches: row.touches + 1,
      updatedAt: desk.now,
    })
    .where(and(eq(orders.organizationId, organizationId), eq(orders.id, orderId)));
  await desk.audit("order.approved", orderId, {
    quoteId: quote.id,
    revision: quote.revision,
    total: quote.totals.total,
  });
  return { quote, order: await readOrder(desk, orderId) };
}

/** Takes an open order off the list without a quote. What was decided on it stays. */
export async function closeOrder(desk: Desk, orderId: string, reason: string): Promise<StoredOrder> {
  const { row } = await holdOpenOrder(desk, orderId);
  await desk.db
    .update(orders)
    .set({
      status: "closed",
      closedBy: desk.caller.by,
      closedAt: desk.now,
      closedReason: reason,
      updatedAt: desk.now,
    })
    .where(and(eq(orders.organizationId, row.organizationId), eq(orders.id, orderId)));
  await desk.audit("order.closed", orderId);
  return readOrder(desk, orderId);
}

/** Opens an approved or closed order again. A quote on file stands until the order is approved once more. */
export async function reviseOrder(desk: Desk, orderId: string): Promise<StoredOrder> {
  const before = await holdOrder(desk, orderId);
  if (before.row.status === "open") {
    throw new ApiProblem("order-open", "This order is open already, so there is nothing to reopen.");
  }
  const chosen = before.row.customerChosen ? before.row.customerId : undefined;
  await desk.db
    .update(orders)
    .set({
      status: "open",
      snapshot: null,
      closedBy: null,
      closedAt: null,
      closedReason: null,
      result: read(before.doc, chosen, await desk.desk()),
      deskVersion: desk.caller.organization.deskVersion,
      activeAt: desk.now,
      updatedAt: desk.now,
    })
    .where(and(eq(orders.organizationId, before.row.organizationId), eq(orders.id, orderId)));
  await desk.audit("order.reopened", orderId, { quoteId: before.quoteId });
  return readOrder(desk, orderId);
}
