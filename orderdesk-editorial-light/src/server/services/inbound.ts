import { and, eq, inArray } from "drizzle-orm";
import { A_PICTURE } from "@/lib/attached";
import { mailText } from "@/lib/intake";
import { looksLikeLogo } from "@/lib/intake/files";
import { hasDataTable, htmlText } from "@/lib/intake/html";
import { SMALL_PICTURE } from "@/lib/intake/mail";
import { MOST_LINES } from "@/lib/too-long";
import type { CameAlong } from "@/lib/intake/pasted";
import { oneLine, storable } from "@/server/api/schemas";
import { inTransaction, type Db } from "@/server/db/client";
import { documents, inboundAddresses, inboundMessages, orders, organizations } from "@/server/db/schema";
import { MB } from "@/server/http/body";
import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";
import { errorFields, log } from "@/server/log";
import {
  download,
  MOST_LISTED,
  receivedAttachments,
  receivedEmail,
  type ReceivedAttachment,
  type ReceivedEmail,
} from "@/server/outbound/resend";
import { deskOn } from "@/server/services/desk";
import { filed, MOST_CHARACTERS, readFile } from "@/server/services/intake";
import { ALL_ATTACHMENTS, fileDocument, MORE_ATTACHMENTS, WHOLE_MESSAGE } from "@/server/services/orders";

/**
 * Mail from contractors. One message becomes one request: what they wrote,
 * followed by what was in the attachments, the way the workbench reads a saved
 * email.
 *
 * The mail service may deliver the same message more than once, and gives up
 * waiting for an answer long before a slow scan is read. So the message is
 * stored under the service's own id, and whoever comes second changes nothing.
 *
 * A message is worth more than its attachments. Whatever is wrong with those is
 * written down next to it, and the message is filed all the same. A file nobody
 * could read keeps a row of its own in the text, so the order asks about it.
 */

/** In ms. The route may take 120 seconds, and filing needs some of them. */
export const PATIENCE = {
  /** For everything that is fetched and read. */
  whole: 90_000,
  /** For one attachment, so that a slow one leaves time for the others. */
  file: 45_000,
  /** How old a message may be for us to have it delivered again, in the hope that an attachment can be had by then. */
  young: 10 * 60_000,
};

const MOST_ATTACHMENTS = 10;
const MOST_BYTES = 15 * MB;
/** The names of the attachments take room too. */
const MOST_IN_ALL = MOST_CHARACTERS - 30_000;
/** Of the message itself, so that something is left for a list that came with it. */
const MOST_IN_BODY = 400_000;

/** The address in "Mike Dorsey <mike@dorsey.example>", and the name if there is one. */
export function parseAddress(text: string): { name: string; email?: string } {
  const [, name, email] = /^\s*(.*?)\s*<([^<>\s]+@[^<>\s]+)>\s*$/.exec(text) ?? [];
  if (email) return { name: name.replace(/^"(.*)"$/, "$1").replace(/\\(.)/g, "$1") || email, email };
  const bare = text.trim();
  return bare.includes("@") ? { name: bare, email: bare } : { name: bare || "Unknown sender" };
}

const addressOf = (text: string): string => (parseAddress(text).email ?? "").toLowerCase();

/** What was read of one file that came along, or why nothing was. */
type Attached =
  | { filename: string; text: string; scan: boolean }
  | {
      /** Or what stands in for one: see ALL_ATTACHMENTS. */
      filename: string;
      /** In whole sentences, for whoever wants to know. */
      reason: string;
      /** In a few words, for its row in the text. */
      brief: string | null;
      /** A picture in the message itself that looks like a logo. */
      decoration: boolean;
    };

const isPicture = ({ content_type }: ReceivedAttachment) => /^image\//i.test(content_type ?? "");
const isInline = ({ content_disposition }: ReceivedAttachment) => /^inline/i.test(content_disposition ?? "");
/** Icons and logos in a signature are pictures too. A photo of a list is larger. */
const isOrnament = (one: ReceivedAttachment) => isPicture(one) && isInline(one) && (one.size ?? 0) < SMALL_PICTURE;

/** A price list, most likely: every row of one has a number in it. Nobody could go through it as one order. */
const isTooLong = (text: string) => text.split("\n").filter((row) => /\d/.test(row)).length > MOST_LINES;
const MORE_ROWS = `more than ${MOST_LINES.toLocaleString("en-US")} rows`;

interface Reading {
  emailId: string;
  receivedAt: Date;
  /** Ends when the time for the whole message is up. */
  signal: AbortSignal;
  /** Whether it is worth having the message delivered again when an attachment cannot be had right now. */
  mayWait: boolean;
  /** Characters that attachments may add. */
  room: number;
}

/** Why something could not be fetched, unless the whole message had better come again later. */
function reasonFor(error: unknown, { mayWait }: Reading, late: boolean): string {
  if (late) return "It took too long to fetch and read.";
  if (error instanceof ApiProblem) {
    if (error.code === "service-unreachable" && mayWait) throw error;
    return error.detail;
  }
  log("error", "inbound-attachment", errorFields(error));
  return "Something went wrong on our side while we read it.";
}

async function readAttachments(reading: Reading): Promise<Attached[]> {
  const { emailId, receivedAt, signal } = reading;
  const files: Attached[] = [];
  const passOver = (filename: string, reason: string, brief: string | null = null, decoration = false) =>
    void files.push({ filename, reason, brief, decoration });

  let all: ReceivedAttachment[];
  let hasMore: boolean;
  try {
    const listed = await receivedAttachments(emailId, signal);
    all = listed.data.filter((a) => !isOrnament(a));
    hasMore = listed.has_more === true;
  } catch (error) {
    passOver(ALL_ATTACHMENTS, reasonFor(error, reading, signal.aborted));
    return files;
  }
  let { room } = reading;
  for (const [i, attachment] of all.entries()) {
    const filename = oneLine(storable(attachment.filename ?? "")).slice(0, 200) || `Attachment ${i + 1}`;
    // Several pictures in a row are one question, so it helps to know that this is one.
    const picture = isPicture(attachment) ? A_PICTURE : null;
    if (i >= MOST_ATTACHMENTS) {
      passOver(filename, `Only the first ${MOST_ATTACHMENTS} attachments are read.`, picture);
      continue;
    }
    if ((attachment.size ?? 0) > MOST_BYTES) {
      const large = `larger than ${MOST_BYTES / MB} MB`;
      passOver(filename, `It is ${large}.`, picture ?? large);
      continue;
    }
    const time = AbortSignal.any([signal, AbortSignal.timeout(PATIENCE.file)]);
    try {
      const bytes = await download(attachment, MOST_BYTES, time);
      const type = attachment.content_type ?? "";
      const result = await readFile(new File([bytes], filename, { type }), receivedAt, time);
      if (!result.ok) {
        const { reason, brief } = result;
        const logo = brief === A_PICTURE && isInline(attachment) && looksLikeLogo(filename, bytes.byteLength);
        if (time.aborted) passOver(filename, reasonFor(null, reading, true), picture);
        else passOver(filename, reason, brief, logo);
      } else if (isTooLong(result.doc.text)) {
        passOver(filename, `It has ${MORE_ROWS}, and that is more than one order takes.`, MORE_ROWS);
      } else if (result.doc.text.length > room) {
        const most = MOST_CHARACTERS.toLocaleString("en-US");
        passOver(filename, `With it, the request would be longer than ${most} characters.`, "too long to go with the rest");
      } else {
        room -= result.doc.text.length;
        files.push({ filename, text: result.doc.text, scan: result.scan });
      }
    } catch (error) {
      passOver(filename, reasonFor(error, reading, time.aborted), picture);
    }
  }
  if (hasMore) passOver(MORE_ATTACHMENTS, `The message has more than the ${MOST_LISTED} that were listed.`);
  return files;
}

/** The file as it goes into the text. Nothing for what is about more than one: its warning says it. */
function rowOf(file: Attached): CameAlong[] {
  if ("text" in file) return [file];
  const { filename, brief: why, decoration } = file;
  return filename === ALL_ATTACHMENTS || filename === MORE_ATTACHMENTS ? [] : [{ filename, unread: { why, decoration } }];
}

/** What they wrote: the plain version, unless a table in the HTML version got lost in it. */
function bodyText({ text, html }: ReceivedEmail): string {
  const rich = html?.trim() ? htmlText(html) : "";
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
  const signal = AbortSignal.timeout(PATIENCE.whole);
  const email = await receivedEmail(emailId, signal);
  const sentAt = new Date(email.created_at ?? NaN);
  const receivedAt = Number.isNaN(sentAt.getTime()) || sentAt > now ? now : sentAt;
  const written = bodyText(email);
  const body = written.slice(0, MOST_IN_BODY);
  const files = await readAttachments({
    emailId,
    receivedAt,
    signal,
    mayWait: now.getTime() - sentAt.getTime() < PATIENCE.young,
    room: MOST_IN_ALL - body.length,
  });
  const read = files.flatMap((file) => ("text" in file ? [file] : []));
  // A logo is mentioned in the text. Nobody has to be warned about it.
  const unread = files.flatMap((file) =>
    "text" in file || file.decoration ? [] : [{ filename: file.filename, reason: file.reason }],
  );
  if (body.length < written.length) {
    const most = MOST_IN_BODY.toLocaleString("en-US");
    unread.unshift({
      filename: WHOLE_MESSAGE,
      reason: `It is longer than ${most} characters. Only the beginning was read.`,
    });
  }
  const from = parseAddress(storable(email.from));
  const subject = oneLine(storable(email.subject ?? "")).slice(0, 400) || "No subject";
  const dmarc = email.authentication?.dmarc;
  const senderVerified = dmarc === "pass" ? true : dmarc === "fail" ? false : null;

  const text = mailText(body, files.flatMap(rowOf));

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
