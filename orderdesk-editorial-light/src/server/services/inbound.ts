import { and, eq, inArray } from "drizzle-orm";
import { mailText } from "@/lib/intake";
import { hasDataTable } from "@/lib/intake/html";
import { storable } from "@/server/api/schemas";
import { inTransaction, type Db } from "@/server/db/client";
import { documents, inboundAddresses, inboundMessages, orders, organizations } from "@/server/db/schema";
import { MB } from "@/server/http/body";
import { newId } from "@/server/ids";
import { log } from "@/server/log";
import {
  download,
  receivedAttachments,
  receivedEmail,
  type ReceivedAttachment,
  type ReceivedEmail,
} from "@/server/outbound/resend";
import { deskOn } from "@/server/services/desk";
import { filed, readFile } from "@/server/services/intake";
import { fileDocument } from "@/server/services/orders";

/**
 * Mail from contractors. One message becomes one request: what they wrote,
 * followed by what was in the attachments, the way the workbench reads a saved
 * email.
 *
 * The mail service may deliver the same message more than once, and gives up
 * waiting for an answer long before a slow scan is read. So the message is
 * stored under the service's own id, and whoever comes second changes nothing.
 */

const MOST_ATTACHMENTS = 10;
const MOST_BYTES = 15 * MB;
/** Logos and social media icons in a signature are pictures too. A photo of a list is larger. */
const LARGEST_ORNAMENT = 40 * 1024;

/** The address in "Mike Dorsey <mike@dorsey.example>", and the name if there is one. */
export function parseAddress(text: string): { name: string; email?: string } {
  const [, name, email] = /^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/.exec(text) ?? [];
  if (email) return { name: name.replace(/^"(.*)"$/, "$1").replace(/\\(.)/g, "$1") || email, email };
  const bare = text.trim();
  return bare.includes("@") ? { name: bare, email: bare } : { name: bare || "Unknown sender" };
}

const addressOf = (text: string): string => (parseAddress(text).email ?? "").toLowerCase();

/** One file that came along. */
interface Attached {
  filename: string;
  text: string;
  scan: boolean;
  /** Why there is no text: in a few words for the request itself, and in full. */
  unread: { brief: string; reason: string } | null;
}

const isOrnament = ({ content_type, content_disposition, size }: ReceivedAttachment) =>
  /^image\//i.test(content_type ?? "") &&
  /^inline/i.test(content_disposition ?? "") &&
  (size ?? 0) < LARGEST_ORNAMENT;

async function readAttachments(emailId: string, receivedAt: Date): Promise<Attached[]> {
  const all = (await receivedAttachments(emailId)).filter((a) => !isOrnament(a));
  const files: Attached[] = [];
  for (const [i, attachment] of all.entries()) {
    const filename = storable(attachment.filename?.trim() || `Attachment ${i + 1}`).slice(0, 200);
    const passOver = (brief: string, reason: string) =>
      files.push({ filename, text: "", scan: false, unread: { brief, reason } });
    if (i >= MOST_ATTACHMENTS) {
      passOver("too many files", `Only the first ${MOST_ATTACHMENTS} attachments are read.`);
      continue;
    }
    if ((attachment.size ?? 0) > MOST_BYTES) {
      passOver("too large", `It is larger than ${MOST_BYTES / MB} MB.`);
      continue;
    }
    const bytes = await download(attachment, MOST_BYTES);
    const type = attachment.content_type ?? "";
    const result = await readFile(new File([bytes], filename, { type }), receivedAt);
    if (result.ok) files.push({ filename, text: result.doc.text, scan: result.scan, unread: null });
    else passOver(result.scan ? "a picture" : "we cannot open it", result.reason);
  }
  return files;
}

/** What they wrote: the plain version, unless a table in the HTML version got lost in it. */
async function bodyText({ text, html }: ReceivedEmail, at: Date): Promise<string> {
  const page = html?.trim() ? await readFile(new File([html], "message.html", { type: "text/html" }), at) : null;
  const rich = page?.ok ? page.doc.text : "";
  if (!text?.trim()) return rich;
  return hasDataTable(rich) && !hasDataTable(text) ? rich : text;
}

export interface Received {
  outcome: "filed" | "repeated" | "ignored";
  documents: { id: string; orderId: string }[];
}

export async function receiveEmail(
  db: Db,
  { emailId, recipients }: { emailId: string; recipients: string[] },
  { requestId, now }: { requestId: string; now: Date },
): Promise<Received> {
  const wanted = [...new Set(recipients.map(addressOf).filter(Boolean))];
  const found =
    wanted.length === 0
      ? []
      : await db
          .selectDistinctOn([organizations.id], {
            id: organizations.id,
            name: organizations.name,
            brand: organizations.brand,
            deskVersion: organizations.deskVersion,
          })
          .from(inboundAddresses)
          .innerJoin(organizations, eq(organizations.id, inboundAddresses.organizationId))
          .where(inArray(inboundAddresses.address, wanted))
          .orderBy(organizations.id);
  if (found.length === 0) {
    log("warn", "inbound-email", { requestId, outcome: "ignored", reason: "no organization has this address" });
    return { outcome: "ignored", documents: [] };
  }

  const onFile = await db
    .select({ organizationId: documents.organizationId, id: documents.id, orderId: orders.id })
    .from(inboundMessages)
    .innerJoin(
      documents,
      and(
        eq(documents.organizationId, inboundMessages.organizationId),
        eq(documents.messageId, inboundMessages.id),
      ),
    )
    .innerJoin(
      orders,
      and(eq(orders.organizationId, documents.organizationId), eq(orders.documentId, documents.id)),
    )
    .where(
      and(
        inArray(inboundMessages.organizationId, found.map((o) => o.id)),
        eq(inboundMessages.providerId, emailId),
      ),
    );
  const missing = found.filter((o) => !onFile.some((row) => row.organizationId === o.id));
  const known = onFile.map(({ id, orderId }) => ({ id, orderId }));
  if (missing.length === 0) return { outcome: "repeated", documents: known };

  // Everything that can be slow or fail happens before the transaction.
  const email = await receivedEmail(emailId);
  const sentAt = new Date(email.created_at ?? NaN);
  const receivedAt = Number.isNaN(sentAt.getTime()) || sentAt > now ? now : sentAt;
  const files = await readAttachments(emailId, receivedAt);
  const read = files.filter((file) => !file.unread);
  const unread = files.flatMap((file) =>
    file.unread ? [{ filename: file.filename, reason: file.unread.reason }] : [],
  );
  const from = parseAddress(storable(email.from));
  const subject = storable(email.subject?.trim() || "No subject").slice(0, 400);
  const dmarc = email.authentication?.dmarc;
  const senderVerified = dmarc === "pass" ? true : dmarc === "fail" ? false : null;

  const text = mailText(
    await bodyText(email, receivedAt),
    files.map(({ filename, text, unread }) => ({
      filename: unread ? `${filename} (not read: ${unread.brief})` : filename,
      text,
    })),
  );

  const made: Received["documents"] = [];
  for (const organization of missing) {
    const filedHere = await inTransaction(db, async (tx) => {
      const messageId = newId("msg");
      const [stored] = await tx
        .insert(inboundMessages)
        .values({
          organizationId: organization.id,
          id: messageId,
          providerId: emailId,
          fromAddress: from.email ?? "",
          senderVerified,
          subject,
          unread,
          receivedAt,
        })
        .onConflictDoNothing()
        .returning({ id: inboundMessages.id });
      if (!stored) return null; // Delivered twice at the same moment, and the other one was first.

      const doc = filed({
        id: "",
        origin: "rfq",
        channel: read.length > 0 ? "pdf" : "email",
        title: subject,
        from,
        receivedAt: receivedAt.toISOString(),
        // Someone has to look at a message that says nothing.
        text: text.trim() ? text : subject,
        ...(read.length > 0
          ? {
              attachment: {
                filename: read.map((r) => r.filename).join(", "),
                kind: read.some((r) => r.scan) ? "scan" : "digital",
              },
            }
          : {}),
      });
      const desk = deskOn(tx, {
        now,
        requestId,
        caller: { organization, key: null, person: null, by: "Inbound email" },
      });
      // A sender the domain disowns does not get anybody's account, and their prices with it.
      const customerId = senderVerified === false ? null : undefined;
      const order = await fileDocument(desk, doc, { messageId, customerId });
      return { id: doc.id, orderId: order.row.id };
    });
    if (filedHere) made.push(filedHere);
  }
  log("info", "inbound-email", {
    requestId,
    outcome: made.length > 0 ? "filed" : "repeated",
    attachments: read.length,
    unread: unread.length,
    senderVerified,
  });
  return { outcome: made.length > 0 ? "filed" : "repeated", documents: [...known, ...made] };
}

/** What is known about the message a document came with. */
export async function messageOf(db: Db, organizationId: string, documentId: string) {
  const [row] = await db
    .select({ message: inboundMessages })
    .from(documents)
    .innerJoin(
      inboundMessages,
      and(
        eq(inboundMessages.organizationId, documents.organizationId),
        eq(inboundMessages.id, documents.messageId),
      ),
    )
    .where(and(eq(documents.organizationId, organizationId), eq(documents.id, documentId)));
  return row?.message ?? null;
}
