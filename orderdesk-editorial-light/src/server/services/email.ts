import { and, desc, eq, inArray, ne, or } from "drizzle-orm";
import { quoteFileName } from "@/lib/export/filenames";
import { quoteEmail } from "@/lib/export/quote-email";
import { quoteStatus } from "@/lib/quotes";
import type { Brand, Quote } from "@/lib/types";
import { oneLine } from "@/server/api/schemas";
import { sha256 } from "@/server/crypto";
import { outboundMessages } from "@/server/db/schema";
import { env } from "@/server/env";
import { ApiProblem } from "@/server/http/problem";
import { newId } from "@/server/ids";
import { NobodyKnows } from "@/server/outbound/http";
import { sendEmail } from "@/server/outbound/resend";
import { nowKnown } from "@/server/progress";
import type { Desk } from "@/server/services/desk";
import { addQuoteEvent, holdQuote } from "@/server/services/quotes";

/** Sending a quote to the contractor, from the company's own address, with the PDF attached. */

export interface QuoteMail {
  to: string[];
  cc: string[];
  subject?: string;
  /** What the rep wrote above the quote. Left out, the suggested message is used. */
  message?: string;
  /** Refuse to send when the quote has moved on from this revision. */
  revision?: number;
}

/** QUOTE_FROM_EMAIL with the company's name in front, unless it already comes with one. */
export function fromAddress(setting: string, brand: Pick<Brand, "name">): string {
  if (setting.includes("<")) return setting;
  return `"${brand.name.replace(/[\\"]/g, "\\$&")}" <${setting}>`;
}

/** The quote has to be the one the caller means, and still worth sending. */
export function checkCurrent(quote: Quote, now: Date, revision?: number): void {
  if (revision !== undefined && revision !== quote.revision) {
    throw new ApiProblem("quote-revised", `${quote.id} is at revision ${quote.revision}, not ${revision}.`, {
      extra: { revision: quote.revision },
    });
  }
  const status = quoteStatus(quote, now);
  if (status === "lost") throw new ApiProblem("quote-lost", `${quote.id} is marked as lost.`);
  if (status === "expired") {
    throw new ApiProblem("quote-expired", `${quote.id} was good through ${quote.validUntil.slice(0, 10)}.`);
  }
}

type MessageRow = typeof outboundMessages.$inferSelect;

/** Well over the time a call can take. A message that is still being sent by then was cut short on our side. */
const LONGEST = 2 * 60_000;

export const statusOf = ({ status, createdAt }: MessageRow, now: Date): MessageRow["status"] =>
  status === "sending" && now.getTime() - createdAt.getTime() > LONGEST ? "unknown" : status;

/** Any of these may be on its way to the reader. */
const MAY_BE_OUT: MessageRow["status"][] = ["sending", "unknown"];

const TELLS = "the service can tell that it is the same one.";
const UNKNOWN = `We do not know whether it went out. Send the same message again, and ${TELLS}`;

export async function emailQuote(
  desk: Desk,
  quoteId: string,
  mail: QuoteMail,
  repeatKey: string | null,
): Promise<void> {
  const { organization, by } = desk.caller;
  const { brand, id: organizationId } = organization;
  const from = fromAddress(env().QUOTE_FROM_EMAIL!, brand);

  const { quote, email, id, before } = await desk.inOne(async ({ db: tx }) => {
    const held = await holdQuote(tx, organizationId, quoteId);
    checkCurrent(held, desk.now, mail.revision);
    const { subject, text, html } = quoteEmail(held, brand, mail.message);
    const written = {
      from,
      to: mail.to,
      cc: mail.cc,
      replyTo: brand.email,
      // It becomes a header, and the title of a request can come from anywhere.
      subject: oneLine(mail.subject ?? subject),
      text,
      html,
    };
    const fingerprint = sha256(JSON.stringify([held.revision, brand, written]));
    // The same call again has to be the same message, or a lost answer means two mails.
    // The same key for another message is another message with a record of its own.
    const own = repeatKey
      ? `eml_${sha256(JSON.stringify([organizationId, repeatKey, quoteId, fingerprint])).slice(0, 20)}`
      : newId("eml");
    const [known] = await tx
      .select()
      .from(outboundMessages)
      .where(
        and(
          eq(outboundMessages.organizationId, organizationId),
          eq(outboundMessages.quoteId, quoteId),
          eq(outboundMessages.fingerprint, fingerprint),
          or(eq(outboundMessages.id, own), inArray(outboundMessages.status, MAY_BE_OUT)),
        ),
      )
      .orderBy(desc(outboundMessages.createdAt))
      .limit(1);
    const message = { toAddresses: [...mail.to, ...mail.cc], subject: written.subject, sentBy: by, createdAt: desk.now };
    const row = { organizationId, id: known?.id ?? own, quoteId, revision: held.revision, fingerprint, ...message };
    if (known?.status !== "sent") {
      await tx
        .insert(outboundMessages)
        .values(row)
        .onConflictDoUpdate({
          target: [outboundMessages.organizationId, outboundMessages.id],
          set: { ...message, status: "sending", error: null },
        });
    }
    return { quote: held, email: written, id: row.id, before: known?.status };
  });
  // The first answer got lost on its way to the caller. The message did not.
  if (before === "sent") return;

  // A slower try may have been told by now that it went out.
  const notSentYet = and(
    eq(outboundMessages.organizationId, organizationId),
    eq(outboundMessages.id, id),
    ne(outboundMessages.status, "sent"),
  );
  let providerId: string;
  try {
    const { quotePdf } = await import("@/server/services/render");
    const attachments = [{ filename: quoteFileName(quote, "pdf"), bytes: await quotePdf(quote, brand) }];
    providerId = (await sendEmail({ ...email, attachments }, `quote/${id}`)).id;
  } catch (error) {
    // No to this try says nothing about one before it.
    const unknown = error instanceof NobodyKnows || (before !== undefined && MAY_BE_OUT.includes(before));
    const why = error instanceof ApiProblem ? `${error.detail} ` : "";
    nowKnown(`${why}${unknown ? UNKNOWN : "The email did not go out."}`);
    await desk.inOne(async ({ db: tx, audit }) => {
      const [after] = await tx
        .update(outboundMessages)
        .set({
          status: unknown ? "unknown" : "failed",
          error: error instanceof ApiProblem ? error.code : "internal-error",
        })
        .where(notSentYet)
        .returning();
      if (after && unknown) await audit("quote.send-unknown", quoteId, { messageId: id, revision: quote.revision });
    });
    if (!unknown || !(error instanceof ApiProblem)) throw error;
    throw new ApiProblem(error.code, `${error.detail} ${UNKNOWN}`, error.more);
  }

  const sentAt = new Date();
  nowKnown(`The email went out, and our note of it may be missing. Send the same message again to have it noted: ${TELLS}`);
  await desk.inOne(async ({ db: tx, audit }) => {
    const held = await holdQuote(tx, organizationId, quoteId);
    const [after] = await tx
      .update(outboundMessages)
      .set({ status: "sent", providerId, sentAt, error: null })
      .where(notSentYet)
      .returning();
    // Two calls for the same message at once. The other one has noted it.
    if (!after) return;
    await audit("quote.sent", quoteId, {
      messageId: id,
      revision: quote.revision,
      recipients: mail.to.length + mail.cc.length,
    });
    // Someone may have revised it while the mail was on its way. Then the new revision is still unsent.
    if (held.revision !== quote.revision) return;
    await addQuoteEvent(tx, organizationId, held, { kind: "sent", at: sentAt.toISOString(), by });
  });
  nowKnown("The email went out, and that is on file.");
}
