import { and, eq } from "drizzle-orm";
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
import { sendEmail } from "@/server/outbound/resend";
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

export interface SentMail {
  id: string;
  quoteId: string;
  revision: number;
  to: string[];
  cc: string[];
  subject: string;
  sentAt: string;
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

export async function emailQuote(
  desk: Desk,
  quoteId: string,
  mail: QuoteMail,
  repeatKey: string | null,
): Promise<{ message: SentMail; quote: Quote }> {
  const { organization, by } = desk.caller;
  const organizationId = organization.id;
  // The same call again has to be the same message, or a lost answer means two mails.
  // The same key for another call, after a failure, is another message with a record of its own.
  const id = repeatKey
    ? `eml_${sha256(JSON.stringify([organizationId, repeatKey, quoteId, mail])).slice(0, 20)}`
    : newId("eml");
  const mine = and(eq(outboundMessages.organizationId, organizationId), eq(outboundMessages.id, id));

  const { quote, subject, content } = await desk.inOne(async ({ db: tx }) => {
    const held = await holdQuote(tx, organizationId, quoteId);
    checkCurrent(held, desk.now, mail.revision);
    const written = quoteEmail(held, organization.brand, mail.message);
    const message = {
      revision: held.revision,
      toAddresses: [...mail.to, ...mail.cc],
      // It becomes a header, and the title of a request can come from anywhere.
      subject: oneLine(mail.subject ?? written.subject),
      sentBy: by,
      createdAt: desk.now,
    };
    await tx
      .insert(outboundMessages)
      .values({ organizationId, id, quoteId, ...message })
      .onConflictDoUpdate({
        target: [outboundMessages.organizationId, outboundMessages.id],
        set: { ...message, status: "sending", sentAt: null, error: null },
      });
    return { quote: held, subject: message.subject, content: written };
  });

  let providerId: string;
  try {
    const { quotePdf } = await import("@/server/services/render");
    const sent = await sendEmail(
      {
        from: fromAddress(env().QUOTE_FROM_EMAIL!, organization.brand),
        to: mail.to,
        cc: mail.cc,
        replyTo: organization.brand.email,
        subject,
        text: content.text,
        html: content.html,
        attachments: [
          {
            filename: quoteFileName(quote, "pdf"),
            bytes: await quotePdf(quote, organization.brand),
          },
        ],
      },
      `quote/${id}`,
    );
    providerId = sent.id;
  } catch (error) {
    await desk.db
      .update(outboundMessages)
      .set({ status: "failed", error: error instanceof ApiProblem ? error.code : "internal-error" })
      .where(mine);
    throw error;
  }

  const sentAt = new Date();
  const after = await desk.inOne(async ({ db: tx, audit }) => {
    const held = await holdQuote(tx, organizationId, quoteId);
    await tx
      .update(outboundMessages)
      .set({ status: "sent", providerId, sentAt, error: null })
      .where(mine);
    await audit("quote.sent", quoteId, {
      messageId: id,
      revision: quote.revision,
      recipients: mail.to.length + mail.cc.length,
    });
    // Someone may have revised it while the mail was on its way. Then the new revision is still unsent.
    if (held.revision !== quote.revision) return held;
    return addQuoteEvent(tx, organizationId, held, { kind: "sent", at: sentAt.toISOString(), by });
  });
  return {
    message: {
      id,
      quoteId,
      revision: quote.revision,
      to: mail.to,
      cc: mail.cc,
      subject,
      sentAt: sentAt.toISOString(),
    },
    quote: after,
  };
}
