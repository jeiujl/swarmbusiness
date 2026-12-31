import { and, desc, eq } from "drizzle-orm";
import type { z } from "zod";
import { nextStepLabel, readinessLabel } from "@/lib/labels";
import { readiness } from "@/lib/order";
import { quoteStatus, stepsNow } from "@/lib/quotes";
import { NOT_IN_ONE } from "@/lib/too-long";
import type { EngineResult, SourceDoc, WorkingOrder } from "@/lib/types";
import { inHandOf } from "@/lib/versions";
import type {
  ApiKey,
  DocumentSummary,
  ExceptionInQueue,
  Order,
  QuoteOnFile,
  QuoteSummary,
  Reading,
} from "@/server/api/schemas";
import { outboundMessages } from "@/server/db/schema";
import { deliveriesOf, warningsOf } from "@/server/services/deliveries";
import type { Desk } from "@/server/services/desk";
import { statusOf } from "@/server/services/email";
import type { KeyRow } from "@/server/services/keys";
import type { ListedException, QuoteListRow } from "@/server/services/lists";
import { ENDED, warningsOn, type StoredOrder } from "@/server/services/orders";
import { readQuote, versionsOnFile } from "@/server/services/quotes";

/** What the services work with, in the shapes the API answers with. */

const iso = (at: Date | null): string | null => at?.toISOString() ?? null;

const labelOf = ({ row, read, readiness }: StoredOrder): string => {
  if (row.status !== "open") return ENDED[row.status];
  return read.tooLong ? NOT_IN_ONE : readinessLabel(readiness);
};

/** The customer's whole record stays out: it holds every price they have been invoiced at. */
const standing = ({ customer, tier, branch, lines, totals, notices }: WorkingOrder, chosen: boolean) => ({
  customer: { id: customer?.id ?? null, name: customer?.name ?? null, chosen },
  ...{ tier, branch, lines, totals, notices },
});

/** How many lines it was too many is said in the warnings. */
const whatWasRead = ({ tooLong: _, ...result }: StoredOrder["read"]): EngineResult => result;

export const orderAnswer = (stored: StoredOrder): z.input<typeof Order> => {
  const { row, doc, decisions, order, exceptions, readiness, nextStep, quoteId } = stored;
  return {
    id: row.id,
    status: row.status,
    document: doc,
    ...standing(order, row.customerChosen),
    warnings: warningsOn(stored),
    readiness,
    label: labelOf(stored),
    nextStep,
    result: whatWasRead(stored.result),
    decisions,
    exceptions: exceptions.map(({ id, lineId, exception }) => ({ id, lineId, ...exception })),
    quoteId,
    closed: row.closedAt && { by: row.closedBy!, at: row.closedAt.toISOString(), reason: row.closedReason! },
    seconds: Math.round(row.seconds),
    touches: row.touches,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
};

/** The same for a request that nobody has worked on and that is not on file. */
export const readingAnswer = (
  document: SourceDoc,
  result: EngineResult,
  order: WorkingOrder,
  chosen: boolean,
): z.input<typeof Reading> => {
  const state = readiness(order);
  return {
    document,
    ...standing(order, chosen),
    readiness: state,
    label: readinessLabel(state),
    nextStep: nextStepLabel(state, order),
    result,
  };
};

const accountOf = ({ order }: StoredOrder) =>
  order.customer && { id: order.customer.id, name: order.customer.name };

export const documentRow = (stored: StoredOrder): z.input<typeof DocumentSummary> => {
  const { row, doc, order, nextStep, quoteId } = stored;
  return {
    id: doc.id,
    title: doc.title,
    from: doc.from?.name ?? null,
    channel: doc.channel,
    origin: doc.origin,
    attachment: doc.attachment?.filename ?? null,
    receivedAt: doc.receivedAt,
    orderId: row.id,
    status: row.status,
    label: labelOf(stored),
    nextStep,
    customer: accountOf(stored),
    lines: order.totals.lines,
    total: order.totals.total,
    quoteId,
  };
};

export const exceptionRow = ({ id, order, lineId }: ListedException): z.input<typeof ExceptionInQueue> => ({
  id,
  orderId: order.row.id,
  lineId,
  title: order.doc.title,
  customer: accountOf(order),
  line: order.order.lines.find((line) => line.id === lineId)!,
  ...order.exceptions.find((exception) => exception.id === id)!.exception,
});

export const quoteRow = (row: QuoteListRow): z.input<typeof QuoteSummary> => ({
  id: row.id,
  revision: row.revision,
  status: row.status,
  orderId: row.orderId,
  customer: { id: row.customerId, name: row.customerName },
  po: row.po,
  job: row.job,
  lines: row.lineCount,
  subtotal: row.subtotal,
  marginPct: row.marginPct,
  recovered: row.recovered,
  total: row.total,
  approvedBy: row.approvedBy,
  createdAt: row.createdAt.toISOString(),
  validUntil: row.validUntil.toISOString(),
});

/** One quote with everything that hangs off it: its history, its mail and its way into the ERP. */
export async function quoteAnswer(
  { db, caller, now }: Pick<Desk, "db" | "caller" | "now">,
  quoteId: string,
  revision?: number,
): Promise<z.input<typeof QuoteOnFile>> {
  const organizationId = caller.organization.id;
  const { quote, newest, orderId } = await readQuote(db, organizationId, quoteId, revision);
  const versions = await versionsOnFile(db, organizationId, newest);
  const replacedBy = versions.find((version) => version.revision > quote.revision);
  const deliveries = await deliveriesOf(db, organizationId, quoteId);
  const delivery = deliveries.find((row) => row.revision === quote.revision);
  const mail = await db
    .select()
    .from(outboundMessages)
    .where(and(eq(outboundMessages.organizationId, organizationId), eq(outboundMessages.quoteId, quoteId)))
    .orderBy(desc(outboundMessages.createdAt), desc(outboundMessages.id))
    .limit(50);
  return {
    status: quoteStatus(quote, replacedBy ? new Date(replacedBy.approvedAt) : now),
    orderId,
    revisions: versions.map(({ events, ...version }) => ({
      ...version,
      sentAt: stepsNow({ events }).findLast(({ kind }) => kind === "sent")?.at ?? null,
    })),
    inHand: inHandOf(versions)?.revision ?? null,
    quote,
    warnings: warningsOf(deliveries, newest, now),
    erp: delivery
      ? {
          id: delivery.id,
          revision: delivery.revision,
          status: delivery.status,
          attempts: delivery.attempts,
          nextAttemptAt: iso(delivery.nextAttemptAt),
          lastStatus: delivery.lastStatus,
          lastError: delivery.lastError,
          reference: delivery.reference,
          releasedBy: delivery.releasedBy,
          createdAt: delivery.createdAt.toISOString(),
          deliveredAt: iso(delivery.deliveredAt),
        }
      : null,
    emails: mail.map((message) => ({
      id: message.id,
      revision: message.revision,
      status: statusOf(message, now),
      to: message.toAddresses,
      subject: message.subject,
      sentBy: message.sentBy,
      createdAt: message.createdAt.toISOString(),
      sentAt: iso(message.sentAt),
    })),
  };
}

export const keyAnswer = (row: KeyRow): z.input<typeof ApiKey> => ({
  id: row.id,
  name: row.name,
  prefix: row.prefix,
  scopes: row.scopes,
  personId: row.personId,
  createdBy: row.createdBy,
  createdAt: row.createdAt.toISOString(),
  lastUsedAt: iso(row.lastUsedAt),
  expiresAt: iso(row.expiresAt),
  revokedAt: iso(row.revokedAt),
});
