import { and, eq, inArray, isNull } from "drizzle-orm";
import { indexBook } from "@/lib/book";
import {
  answeredDecision,
  applyChange,
  askedException,
  asking,
  dated,
  kept,
  keptAsFiled,
  place,
  sayAgain,
  type Answer,
  type Ask,
  type Reading,
} from "@/lib/decisions";
import { spend } from "@/lib/desk";
import { runEngine } from "@/lib/engine";
import { nextStepLabel } from "@/lib/labels";
import { allOnFile, isSamePart, onFile } from "@/lib/on-file";
import {
  approveAll,
  buildQuote,
  canApprove,
  decided,
  picked,
  priceBefore,
  readiness,
  readWith,
  recommendedFor,
  termsOf,
  workingOrder,
  type Decisions,
  type OrderContext,
} from "@/lib/order";
import { changeTo, detailsIn, wrongDay, type Detail, type DetailsChange } from "@/lib/order-details";
import { saidAtTheEnd } from "@/lib/sentences";
import { NOT_IN_ONE, sayTooLong, tooLong } from "@/lib/too-long";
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
import { TO_CHANGE } from "@/server/db/locks";
import {
  documents,
  inboundMessages,
  orders,
  priceExceptions,
  quotes,
  type OrderSnapshot,
} from "@/server/db/schema";
import { requireManager } from "@/server/http/auth";
import { invalid } from "@/server/http/body";
import { ApiProblem, notFound } from "@/server/http/problem";
import { newId } from "@/server/ids";
import type { DeskBook } from "@/server/services/book";
import type { Desk } from "@/server/services/desk";
import { noCostToCompare, ownCost } from "@/server/services/filing";
import { checkLength } from "@/server/services/intake";
import { fileQuote, holdQuote, nextQuoteId } from "@/server/services/quotes";

/**
 * Orders on the server: load one, put the desk's rules from src/lib to work on
 * it, and save what changed. The rules themselves are not in here.
 */

type OrderRow = typeof orders.$inferSelect;
type MessageRow = typeof inboundMessages.$inferSelect;

/** Stand in for a file name where it is not about one file, with how a sentence about them begins. */
export const WHOLE_MESSAGE = "The message itself";
export const ALL_ATTACHMENTS = "All attachments";
export const MORE_ATTACHMENTS = "More attachments";
const NOT_ONE_FILE: Record<string, string> = {
  [WHOLE_MESSAGE]: "Part of the message is missing.",
  [ALL_ATTACHMENTS]: "None of the attachments were read.",
  [MORE_ATTACHMENTS]: "More attachments were not read.",
};

/** An ask that nothing has overtaken, under the key its decision is stored by. */
interface Asked {
  id: string;
  key: string;
  exception: PriceException;
}

export interface StoredException {
  id: string;
  /** The line it is on now. */
  lineId: string;
  exception: PriceException;
}

export interface StoredOrder {
  row: OrderRow;
  doc: SourceDoc;
  /** The mail it came in with. */
  message: MessageRow | null;
  quoteId: string | null;
  /** What was read, before anybody touched it. This is what is stored. */
  read: OrderRow["result"];
  /** The same with what a person set about the whole order, and a question on every line to look at again. */
  result: EngineResult;
  /** By the numbers the lines have now. */
  decisions: Decisions;
  /** About words that are no line now, or that mean something else. */
  behind: LineDecision[];
  /** Which lines somebody has to look at again, in a sentence. */
  again?: string;
  asked: Asked[];
  /** Those of the asks that are on a line. */
  exceptions: StoredException[];
  ctx: OrderContext;
  order: WorkingOrder;
  readiness: Readiness;
  nextStep: string;
}

/* ------------------------------------------------------------------ */
/* Reading                                                             */
/* ------------------------------------------------------------------ */

/**
 * The reading an order is made of. What is more than one order takes has none of its
 * lines, so nobody approves a part of it for the whole. Its text is on file as it came.
 */
const asOrder = (read: EngineResult): OrderRow["result"] =>
  tooLong(read.lines.length) ? { ...read, lines: [], tooLong: read.lines.length } : read;

/** Read once more. An order that has its lines keeps them, however many another catalog finds. */
function readAgain({ row, doc }: Pick<StoredOrder, "row" | "doc">, customerId: string | null | undefined, book: DeskBook) {
  const read = readDoc(doc, customerId, book);
  return row.result.tooLong ? asOrder(read) : read;
}

/** Where an order stands once nobody has to do anything about it any more. */
export const ENDED = { approved: "Approved", closed: "Closed" } as const;

/** How many lines are kept in memory of what was read, all organizations together. */
const MOST_KEPT = 20_000;

const readings = new Map<string, EngineResult>();

/**
 * Reads a request with one catalog, once. Every open order is read again after
 * the catalog has changed, and stays that way until somebody works on it.
 */
function readDoc(doc: SourceDoc, customerId: string | null | undefined, { book, rules }: DeskBook): EngineResult {
  const key = [book.version, doc.id, customerId === undefined ? "detect" : customerId].join("|");
  const result =
    readings.get(key) ??
    runEngine(
      { text: doc.text, from: doc.from, subject: doc.title, receivedAt: doc.receivedAt, customerId, rules },
      book,
    );
  // The one that was asked for last goes last.
  readings.delete(key);
  readings.set(key, result);
  let lines = 0;
  for (const kept of readings.values()) lines += kept.lines.length + 1;
  for (const [oldest, kept] of readings) {
    if (lines <= MOST_KEPT) break;
    readings.delete(oldest);
    lines -= kept.lines.length + 1;
  }
  return result;
}

const readingOf = ({ read, ctx }: Pick<StoredOrder, "read" | "ctx">): Reading => ({
  lines: read.lines,
  book: ctx.book,
  customerId: ctx.customer?.id ?? null,
});

/** Puts the parts of an order together: from the catalog while open, from its snapshot once approved. */
async function assemble(
  { caller, desk }: Pick<Desk, "caller" | "desk">,
  { row, doc, message, quoteId }: Pick<StoredOrder, "row" | "doc" | "message" | "quoteId">,
  asked: Asked[],
): Promise<StoredOrder> {
  const { book, rules }: DeskBook = row.snapshot
    ? { book: indexBook(row.snapshot.book), rules: row.snapshot.rules }
    : await desk();
  const isFiled = row.status === "approved";
  const isOpen = row.status === "open";
  const chosen = row.customerChosen ? row.customerId : undefined;
  const isCurrent = isFiled || row.deskVersion === caller.organization.deskVersion;
  const read: OrderRow["result"] = isCurrent ? row.result : readAgain({ row, doc }, chosen, { book, rules });
  const customerId = chosen === undefined ? read.header.customerId : chosen;
  const { result: told, ctx } = readWith(read, row.details ?? undefined, { receivedAt: doc.receivedAt, rules, customerId, book });

  const stored: Decisions = { ...row.decisions };
  for (const { key, exception } of asked) stored[key] = { ...stored[key], exception };
  const reading = readingOf({ read, ctx });
  // Whatever is stored with a reading was decided on it.
  const readThen = () => ({ ...reading, lines: row.result.lines });
  const undated = { readThen, length: doc.text.length, hasQuote: quoteId !== null };
  const { decisions, behind, again } = place(dated(stored, undated), reading, isFiled);
  const lineIds = new Map(Object.entries(decisions).map(([lineId, { exception }]) => [exception, lineId]));
  const exceptions = asked.flatMap(({ id, exception }) => {
    const lineId = lineIds.get(exception);
    return lineId ? [{ id, lineId, exception }] : [];
  });

  const result = isOpen ? asking(told, again) : told;
  const order = workingOrder(result, decisions, ctx);
  const state = readiness(order);
  return {
    ...{ row, doc, message, quoteId, read, result, decisions, behind, asked, exceptions, ctx, order },
    again: isOpen ? sayAgain(again, result.lines) : undefined,
    readiness: state,
    nextStep: row.status !== "open" ? ENDED[row.status] : read.tooLong ? NOT_IN_ONE : nextStepLabel(state, order),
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
        .map((e) => ({ id: e.id, key: e.lineId, exception: exceptionFromRow(e) }));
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

/** What a person should know before answering a request, in whole sentences. */
export const warningsOn = (order: Pick<StoredOrder, "row" | "message" | "read" | "again">): string[] =>
  [...aboutMail(order), sayTooLong(order.read.tooLong ?? 0), order.again].filter((said) => said != null);

function aboutMail({ row, message }: Pick<StoredOrder, "row" | "message">): string[] {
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
    ...unread.map(({ filename, reason }) => `${NOT_ONE_FILE[filename] ?? `${filename} was not read.`} ${reason}`),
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
    .for(TO_CHANGE);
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
  const read = readDoc(doc, customerId, await desk.desk());
  // Whoever hands it in is told right away. Nobody waits for the answer to a mail, so there the order says it.
  if (!messageId) checkLength(read.lines.length);
  const result = asOrder(read);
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
    lines: read.lines.length,
  });
  return readOrder(desk, orderId);
}

/** Exceptions have a table of their own, so that every ask and answer is kept. */
const withoutExceptions = (stored: Decisions): OrderRow["decisions"] =>
  Object.fromEntries(Object.entries(stored).map(([key, { exception: _, ...decision }]) => [key, decision]));

/**
 * Keeps every ask under the key of the decision it belongs to. An ask is for one
 * item at one price: once no decision has it any more, it is kept as history.
 */
async function moveAsks(desk: Desk, { row, asked }: Pick<StoredOrder, "row" | "asked">, stored: Decisions): Promise<void> {
  const keys = new Map(Object.entries(stored).map(([key, { exception }]) => [exception, key]));
  const dropped = asked.filter(({ exception }) => !keys.has(exception)).map(({ id }) => id);
  if (dropped.length > 0) await supersede(desk, dropped);
  const moved = asked.filter(({ exception, key }) => (keys.get(exception) ?? key) !== key);
  const its = (id: string) => and(eq(priceExceptions.organizationId, row.organizationId), eq(priceExceptions.id, id));
  // Two can trade places, and no two may have the same key at any moment.
  for (const { id } of moved) await desk.db.update(priceExceptions).set({ lineId: id }).where(its(id));
  for (const { id, exception } of moved) await desk.db.update(priceExceptions).set({ lineId: keys.get(exception) }).where(its(id));
}

interface Saved {
  decisions?: Decisions;
  customer?: { id: string | null; chosen: boolean };
  /** What a person set about the whole order, null for nothing. */
  details?: DetailsChange | null;
  /** Waiting for a manager is not time anyone spent on the order. */
  countTime?: boolean;
}

/** Saves a change to an open order, along with the attention it took. */
async function saveOrder(
  desk: Desk,
  before: StoredOrder,
  { decisions = before.decisions, customer, details = before.row.details, countTime = true }: Saved,
): Promise<StoredOrder> {
  const { row } = before;
  await keepTerms(desk, before);
  const stored = kept({ decisions, behind: before.behind }, readingOf(before));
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
    ? readAgain(before, chosen ? customerId : undefined, await desk.desk())
    : before.read;

  await desk.db
    .update(orders)
    .set({
      decisions: withoutExceptions(stored),
      customerId: chosen ? customerId : result.header.customerId,
      customerChosen: chosen,
      details,
      result,
      deskVersion: desk.caller.organization.deskVersion,
      seconds: spent.seconds,
      activeAt: spent.activeAt ? new Date(spent.activeAt) : null,
      touches: row.touches + 1,
      updatedAt: desk.now,
    })
    .where(own);
  await moveAsks(desk, before, stored);
  return readOrder(desk, row.id);
}

const termsOn = ({ order, ctx }: StoredOrder, lineId: string) => {
  const line = order.lines.find(({ id }) => id === lineId);
  return line && termsOf(line, ctx);
};

/** An answer from before its terms were kept was given on the line as it stands until this change. */
async function keepTerms({ db }: Desk, before: StoredOrder): Promise<void> {
  for (const { id, lineId, exception } of before.exceptions) {
    const terms = exception.status === "waiting" || exception.terms ? undefined : termsOn(before, lineId);
    if (!terms) continue;
    await db
      .update(priceExceptions)
      .set({ terms })
      .where(and(eq(priceExceptions.organizationId, before.row.organizationId), eq(priceExceptions.id, id)));
  }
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

/** What was said about the order as a whole. A field that is absent stays, and null for all of it goes back to what was read. */
export async function changeDetails(desk: Desk, orderId: string, given: DetailsChange | null): Promise<StoredOrder> {
  const before = await holdOpenOrder(desk, orderId);
  const stood = detailsIn(before.result.header);
  const wrong = wrongDay(given?.needBy, stood.needBy, desk.now);
  if (wrong) throw invalid("body", [{ path: "details.needBy", message: wrong }]);

  const details = given && changeTo(before.read.header, { ...before.row.details, ...given });
  const after = await saveOrder(desk, before, { details: details ?? null });
  const stands = detailsIn(after.result.header);
  const changed = (Object.keys(stands) as Detail[]).filter((field) => stands[field] !== stood[field]);
  const only = (all: DetailsChange) => Object.fromEntries(changed.map((field) => [field, all[field]]));
  await desk.audit("order.details-changed", orderId, { from: only(stood), to: only(stands) });
  return after;
}

/** A change to one line. A field that is there but undefined takes that decision back. */
export async function decideLine(
  desk: Desk,
  orderId: string,
  lineId: string,
  given: Omit<LineDecision, "exception">,
): Promise<StoredOrder> {
  const before = await holdOpenOrder(desk, orderId);
  const line = lineOf(before, lineId);
  const { book } = before.ctx;
  const { sourced } = given;
  const already = before.decisions[lineId]?.sourced;
  const unit = sourced && noCostToCompare(book, sourced, desk.caller, already && [already]);
  if (unit) throw invalid("body", [{ path: "sourced.uom", message: unit }]);
  const ours = sourced && onFile(book, sourced)?.item;
  // An item from the catalog takes the place of a part to be bought in, and the other way round.
  const change = {
    // Taking the substitute on offer is no answer to which item they mean.
    ...(given.skuId && { sourced: undefined, ...picked(before.order.lines.find(({ id }) => id === lineId)!, given.skuId) }),
    ...(sourced && { skuId: undefined }),
    ...given,
    // One we have on file has the category that sets its floor, and is called what our file calls it.
    ...(sourced &&
      ours && {
        sourced: {
          ...sourced,
          ...(isSamePart(ours, sourced) && { mpn: ours.mpn, brand: ours.brand, description: ours.description }),
          category: ours.category,
        },
      }),
  };
  if (change.skuId && !book.sku(change.skuId)) {
    throw new ApiProblem("validation-failed", `There is no item ${change.skuId}.`, {
      errors: [{ path: "skuId", message: "Is not in your catalog" }],
    });
  }
  const after = await saveOrder(desk, before, {
    decisions: {
      ...before.decisions,
      [lineId]: decided(line, before.decisions[lineId], change, book),
    },
  });
  await desk.audit("order.line-changed", orderId, {
    lineId,
    fields: Object.keys(given),
    // There is no other source for this figure than whoever made the change.
    ...(sourced && { costEntered: sourced.cost, ...ownCost(book, sourced) }),
  });
  return after;
}

/** Takes the recommended fix for whatever is open on the line and signs it off. */
export async function acceptLine(desk: Desk, orderId: string, lineId: string): Promise<StoredOrder> {
  const before = await holdOpenOrder(desk, orderId);
  lineOf(before, lineId);
  const { sku, leftOff } = before.order.lines.find((l) => l.id === lineId)!;
  if (leftOff) {
    throw new ApiProblem("validation-failed", `They took this line back: ${saidAtTheEnd(leftOff.text)}`, {
      errors: [{ path: "lineId", message: "Leave it off with removed: true, or put it back with removed: false" }],
    });
  }
  if (!sku) {
    throw new ApiProblem("validation-failed", "This line has no item, so there is nothing to accept.", {
      errors: [{ path: "lineId", message: "Pick an item for the line first" }],
    });
  }
  const decision = recommendedFor(before.result, before.decisions, lineId, before.ctx);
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
  const was = priceBefore(line, before.decisions[lineId]?.exception);
  const exception = askedException(by, ask, desk.now.toISOString(), termsOf(line, before.ctx), was);
  const id = newId("exc");
  // Under its own number until the decision is stored, and has a key.
  await desk.db
    .insert(priceExceptions)
    .values(exceptionToRow(desk.caller.organization.id, id, orderId, id, exception));

  const order = await saveOrder(
    desk,
    { ...before, asked: [...before.asked, { id, key: id, exception }] },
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

  const waiting = before.exceptions.find(({ id }) => id === exceptionId);
  if (!waiting) {
    throw new ApiProblem(
      "exception-answered",
      "The catalog has changed since, and the line reads as something else now. This ask no longer stands.",
    );
  }

  const { lineId } = waiting;
  const decision = answeredDecision(
    { ...before.decisions[lineId], exception: waiting.exception },
    answer,
    manager.name,
    desk.now.toISOString(),
    termsOn(before, lineId),
  );
  const exception = decision.exception!;
  await desk.db
    .update(priceExceptions)
    .set(exceptionToRow(organizationId, exceptionId, asked.orderId, now.lineId, exception))
    .where(mine);
  const after = await saveOrder(
    desk,
    { ...before, asked: before.asked.map((one) => (one.id === exceptionId ? { ...one, exception } : one)) },
    { decisions: { ...before.decisions, [lineId]: decision }, countTime: false },
  );
  await desk.audit(answer.approved ? "exception.approved" : "exception.declined", exceptionId, {
    orderId: asked.orderId,
    lineId,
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
    result.lines.flatMap((line) => {
      const { skuId, inPlaceOf, sourced } = decisions[line.id] ?? {};
      // A part bought in goes by our own cost and category when it is in the catalog after all.
      const ours = sourced ? allOnFile(ctx.book, sourced).map(({ item }) => item.id) : [];
      return [line.match?.skuId, line.substitute?.skuId, skuId, inPlaceOf, ...ours];
    }),
  );
  order.lines.forEach(({ offer }) => used.add(offer?.skuId));
  return {
    book: {
      version: ctx.book.version,
      skus: ctx.book.skus.filter((sku) => used.has(sku.id)),
      customers: order.customer ? [order.customer] : [],
      ours: ctx.book.ours,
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
  const { row, doc, read, result, ctx } = before;
  if (!canApprove(before.readiness)) {
    throw new ApiProblem("order-not-ready", `${before.nextStep}.`, {
      extra: { readiness: before.readiness, nextStep: before.nextStep },
    });
  }

  const signed = approveAll(result, before.decisions, ctx);
  const organizationId = desk.caller.organization.id;
  const earlier = before.quoteId ? await holdQuote(desk.db, organizationId, before.quoteId) : null;
  const clock = spend({ seconds: row.seconds, activeAt: row.activeAt?.getTime() ?? 0 }, desk.now.getTime());
  const quote = buildQuote(result, signed, ctx, {
    id: earlier?.id ?? (await nextQuoteId(desk.db, organizationId)),
    revision: (earlier?.revision ?? 0) + 1,
    doc,
    approvedAt: desk.now,
    by: desk.caller.by,
    seconds: Math.round(clock.seconds),
    touches: row.touches + 1,
    history: earlier?.events,
  });
  // The contractor is told to ask for this person. When a program approves, the quote names the branch instead.
  if (!desk.caller.person) quote.approval.by = "";
  await fileQuote(desk, organizationId, quote, { orderId, eventsOnFile: earlier?.events.length ?? 0 });

  const stored = keptAsFiled(signed, readingOf(before), doc.text.length);
  await moveAsks(desk, before, stored);
  await desk.db
    .update(orders)
    .set({
      status: "approved",
      decisions: withoutExceptions(stored),
      result: read,
      deskVersion: desk.caller.organization.deskVersion,
      snapshot: snapshotOf(before, signed),
      seconds: clock.seconds,
      activeAt: desk.now,
      touches: row.touches + 1,
      updatedAt: desk.now,
    })
    .where(and(eq(orders.organizationId, organizationId), eq(orders.id, orderId)));
  const allowedBefore = quote.lines.flatMap(({ position, exception }) =>
    exception ? [{ position, by: exception.approvedBy }] : [],
  );
  await desk.audit("order.approved", orderId, {
    quoteId: quote.id,
    revision: quote.revision,
    total: quote.totals.total,
    ...(allowedBefore.length > 0 && { allowedBefore }),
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
  await keepTerms(desk, before);
  const stored = kept(before, readingOf(before));
  await moveAsks(desk, before, stored);
  await desk.db
    .update(orders)
    .set({
      status: "open",
      decisions: withoutExceptions(stored),
      snapshot: null,
      closedBy: null,
      closedAt: null,
      closedReason: null,
      result: readAgain(before, chosen, await desk.desk()),
      deskVersion: desk.caller.organization.deskVersion,
      activeAt: desk.now,
      updatedAt: desk.now,
    })
    .where(and(eq(orders.organizationId, before.row.organizationId), eq(orders.id, orderId)));
  await desk.audit("order.reopened", orderId, { quoteId: before.quoteId });
  return readOrder(desk, orderId);
}
