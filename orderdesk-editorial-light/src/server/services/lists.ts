import { and, asc, desc, eq, gte, inArray, isNull, lt, or, sql, type SQL } from "drizzle-orm";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import type { QuoteStatus } from "@/lib/types";
import {
  auditLog,
  documents,
  orders,
  priceExceptions,
  quoteRevisions,
  quotes,
} from "@/server/db/schema";
import type { ExceptionStatus, OrderStatus } from "@/server/domain";
import type { Desk } from "@/server/services/desk";
import { readOrders, type StoredOrder } from "@/server/services/orders";

/** What is on file, a page at a time. Each list asks for one row more than a page holds. */

/** Where a page left off in a list by time. The id settles which of two at the same moment comes first. */
export type Mark = [at: string, id: string] | null;

const before = (at: AnyPgColumn, id: AnyPgColumn, mark: Mark): SQL | undefined =>
  mark ? sql`(${at}, ${id}) < (${mark[0]}::timestamptz, ${mark[1]})` : undefined;
const after = (at: AnyPgColumn, id: AnyPgColumn, mark: Mark): SQL | undefined =>
  mark ? sql`(${at}, ${id}) > (${mark[0]}::timestamptz, ${mark[1]})` : undefined;

/** Requests, the last to arrive first, with where each order stands today. */
export async function listDocuments(
  desk: Desk,
  { status, mark, limit }: { status?: OrderStatus; mark: Mark; limit: number },
): Promise<StoredOrder[]> {
  const rows = await desk.db
    .select({ orderId: orders.id })
    .from(documents)
    .innerJoin(
      orders,
      and(eq(orders.organizationId, documents.organizationId), eq(orders.documentId, documents.id)),
    )
    .where(
      and(
        eq(documents.organizationId, desk.caller.organization.id),
        status && eq(orders.status, status),
        before(documents.receivedAt, documents.id, mark),
      ),
    )
    .orderBy(desc(documents.receivedAt), desc(documents.id))
    .limit(limit + 1);
  return readOrders(desk, rows.map((row) => row.orderId));
}

/** The order a document was read into. */
export async function orderIdOf({ db, caller }: Desk, documentId: string): Promise<string | null> {
  const [row] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.organizationId, caller.organization.id), eq(orders.documentId, documentId)));
  return row?.id ?? null;
}

export interface ListedException {
  id: string;
  order: StoredOrder;
  lineId: string;
  askedAt: string;
}

/** Asks that nothing has overtaken, the longest wait first. */
function asksAfter({ db, caller }: Desk, status: ExceptionStatus, mark: Mark, most: number) {
  const { id, orderId, askedAt, organizationId, supersededAt } = priceExceptions;
  return db
    .select({ id, orderId, askedAt })
    .from(priceExceptions)
    .innerJoin(orders, and(eq(orders.organizationId, organizationId), eq(orders.id, orderId)))
    .where(
      and(
        eq(organizationId, caller.organization.id),
        eq(priceExceptions.status, status),
        isNull(supersededAt),
        // A line that was left off can take its question along into an approved order.
        status === "waiting" ? eq(orders.status, "open") : undefined,
        after(askedAt, id, mark),
      ),
    )
    .orderBy(asc(askedAt), asc(id))
    .limit(most);
}

/**
 * Prices asked for, the longest wait first. One that is about words that mean
 * something else by now has no line to show, so it is passed over.
 */
export async function listExceptions(
  desk: Desk,
  { status, mark, limit }: { status: ExceptionStatus; mark: Mark; limit: number },
): Promise<ListedException[]> {
  const most = Math.max(limit + 1, 25);
  const listed: ListedException[] = [];
  for (let from = mark; ; ) {
    const rows = await asksAfter(desk, status, from, most);
    const found = await readOrders(desk, [...new Set(rows.map((row) => row.orderId))]);
    const byId = new Map(found.map((order) => [order.row.id, order]));
    for (const { id, orderId, askedAt } of rows) {
      const order = byId.get(orderId)!;
      const on = order.exceptions.find((one) => one.id === id);
      if (on) listed.push({ id, order, lineId: on.lineId, askedAt: askedAt.toISOString() });
    }
    const last = rows.at(-1);
    if (listed.length > limit || !last || rows.length < most) return listed.slice(0, limit + 1);
    from = [last.askedAt.toISOString(), last.id];
  }
}

/** The same answer as quoteStatus in src/lib/quotes.ts, worked out by the database. */
function hasStatus(status: QuoteStatus, now: Date): SQL | undefined {
  const inPlay = or(eq(quotes.status, "open"), eq(quotes.status, "sent"));
  switch (status) {
    case "won":
    case "lost":
      return eq(quotes.status, status);
    case "expired":
      return and(inPlay, lt(quotes.validUntil, now));
    default:
      return and(eq(quotes.status, status), gte(quotes.validUntil, now));
  }
}

export type QuoteListRow = Awaited<ReturnType<typeof listQuotes>>[number];

/** The current revision of every quote, the last approved first. */
export async function listQuotes(
  { db, caller, now }: Desk,
  {
    status,
    customerId,
    mark,
    limit,
  }: { status?: QuoteStatus; customerId?: string; mark: Mark; limit: number },
) {
  const rows = await db
    .select({ quote: quotes, revision: quoteRevisions })
    .from(quotes)
    .innerJoin(
      quoteRevisions,
      and(
        eq(quoteRevisions.organizationId, quotes.organizationId),
        eq(quoteRevisions.quoteId, quotes.id),
        eq(quoteRevisions.revision, quotes.revision),
      ),
    )
    .where(
      and(
        eq(quotes.organizationId, caller.organization.id),
        status && hasStatus(status, now),
        customerId === undefined ? undefined : eq(quoteRevisions.customerId, customerId),
        before(quotes.filedAt, quotes.id, mark),
      ),
    )
    .orderBy(desc(quotes.filedAt), desc(quotes.id))
    .limit(limit + 1);
  return rows.map(({ quote, revision }) => {
    const settled = quote.status === "won" || quote.status === "lost";
    const status: QuoteStatus = !settled && now > quote.validUntil ? "expired" : quote.status;
    return { ...revision, id: quote.id, orderId: quote.orderId, status, filedAt: quote.filedAt };
  });
}

/** The ids of an order, the message it came in with, the prices asked for on it and its quote. */
const idsAround = (organizationId: string, orderId: string): SQL => sql`(
  select ${orderId}::text
  union all select ${orders.documentId} from ${orders}
    where ${orders.organizationId} = ${organizationId} and ${orders.id} = ${orderId}
  union all select ${priceExceptions.id} from ${priceExceptions}
    where ${priceExceptions.organizationId} = ${organizationId} and ${priceExceptions.orderId} = ${orderId}
  union all select ${quotes.id} from ${quotes}
    where ${quotes.organizationId} = ${organizationId} and ${quotes.orderId} = ${orderId}
)`;

/** The audit log, the latest first. */
export const listChanges = (
  { db, caller: { organization } }: Desk,
  { targetId, orderId, beforeId, limit }: { targetId?: string; orderId?: string; beforeId?: number; limit: number },
) =>
  db
    .select()
    .from(auditLog)
    .where(
      and(
        eq(auditLog.organizationId, organization.id),
        targetId === undefined ? undefined : eq(auditLog.targetId, targetId),
        orderId === undefined ? undefined : inArray(auditLog.targetId, idsAround(organization.id, orderId)),
        beforeId === undefined ? undefined : lt(auditLog.id, beforeId),
      ),
    )
    .orderBy(desc(auditLog.id))
    .limit(limit + 1);

