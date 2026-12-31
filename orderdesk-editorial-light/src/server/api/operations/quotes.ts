import { z } from "zod";
import { ERP_LAYOUTS, erpFile } from "@/lib/export/erp";
import { quoteFileName } from "@/lib/export/filenames";
import { quoteStatus, stepsNow } from "@/lib/quotes";
import { quoteAnswer, quoteRow } from "@/server/api/answers";
import { QUOTE, QUOTE_EMAIL, QUOTE_NEWS, RELEASE } from "@/server/api/examples";
import { block, id, line, Quote, QuoteId, QuoteOnFile, QuoteStatus, QuoteSummary } from "@/server/api/schemas";
import { json, KB, MB } from "@/server/http/body";
import { pageFrom, pageOf, pageQuery, readCursor } from "@/server/http/cursor";
import { idempotencyKey } from "@/server/http/idempotency";
import { operation } from "@/server/http/operation";
import { ApiProblem } from "@/server/http/problem";
import type { Desk } from "@/server/services/desk";
import { emailQuote } from "@/server/services/email";
import { releaseQuote } from "@/server/services/erp";
import { listQuotes } from "@/server/services/lists";
import { addNews, holdQuote, readQuote, readQuotes, storeQuote } from "@/server/services/quotes";

/** Approved quotes. Every call on one quote answers with everything on file about it. */

const QuotePath = z.strictObject({ quoteId: QuoteId });
const RevisionQuery = z.strictObject({
  revision: z.coerce
    .number()
    .int()
    .positive()
    .optional()
    .meta({ description: "An earlier one. Left out, the revision that counts." }),
});
const OnlyRevision = z
  .number()
  .int()
  .positive()
  .optional()
  .meta({ description: "Refuse when the quote has moved on from this revision" });

const onFile = { status: 200, description: "The quote", schema: QuoteOnFile } as const;

export const getQuotes = operation({
  id: "listQuotes",
  method: "GET",
  path: "/quotes",
  tag: "Quotes",
  summary: "List quotes",
  description: "The current revision of each, the last approved first.",
  access: "read",
  query: z.strictObject({
    status: QuoteStatus.optional(),
    customerId: id.optional(),
    ...pageQuery(100, 25),
  }),
  reply: { status: 200, description: "A page of quotes", schema: pageOf(QuoteSummary) },
  run: async (context) => {
    const { status, customerId, limit, cursor } = context.query;
    const mark = readCursor(cursor, z.tuple([z.iso.datetime(), z.string()]));
    const rows = await listQuotes(context, { status, customerId, mark, limit });
    return { body: pageFrom(rows, limit, (row) => [row.filedAt.toISOString(), row.id], quoteRow) };
  },
});

export const postQuote = operation({
  id: "storeQuote",
  method: "POST",
  path: "/quotes",
  tag: "Quotes",
  summary: "Store a quote approved in the browser",
  description:
    "Keeps the number it was given there. Storing the same quote again changes nothing, and picks up what has happened to it since. A later revision is filed on top of the earlier ones. The sums are checked, and a quote that does not add up is refused. Cost, margin, floor and tier are worked out here again from what is on file, whatever the quote says, and a price under the floor needs a manager. Payment terms, address, branch, sales tax and freight follow from the account on file, and the last day from the day of the approval. Filed for a rep they have to be right, and errors has the right ones. A manager may file others, and the audit log names them. A part that is bought in has a skuId of SPECIAL- and its line, and counts as one of yours when its number is, whoever is said to make it: then the higher of the two costs counts. When an earlier revision is in the ERP or may be there without anybody knowing, warnings says so. Where someone else has the number, the answer has the next free one under nextId.",
  access: "write",
  body: json(Quote, { maxBytes: 2 * MB, example: QUOTE }),
  work: "whole",
  repeatable: true,
  reply: {
    ...onFile,
    status: 201,
    description: "A new quote or a new revision is on file",
    also: { status: 200, description: "It was on file already" },
  },
  problems: ["quote-number-taken", "manager-required"],
  run: async (context) => {
    const { body: quote } = context;
    const { stored, detail } = await storeQuote(context, quote);
    if (stored !== "unchanged") {
      await context.audit("quote.stored", quote.id, { revision: quote.revision, change: stored, ...detail });
    }
    return {
      status: stored === "new" || stored === "revised" ? 201 : 200,
      body: await quoteAnswer(context, quote.id),
      headers: { Location: `/api/v1/quotes/${quote.id}` },
    };
  },
});

export const getQuote = operation({
  id: "getQuote",
  method: "GET",
  path: "/quotes/{quoteId}",
  tag: "Quotes",
  summary: "Read a quote",
  description: "One revision with its history, its emails and its way into the ERP. This holds cost and margin: it is yours, not the contractor's.",
  access: "read",
  params: QuotePath,
  query: RevisionQuery,
  reply: onFile,
  run: async (context) => ({
    body: await quoteAnswer(context, context.params.quoteId, context.query.revision),
  }),
});

/* ------------------------------------------------------------------ */
/* As files                                                            */
/* ------------------------------------------------------------------ */

/** Works in every browser, for names that are not plain ASCII as well. */
const download = (filename: string) => {
  const plain = filename.replace(/[^\x20-\x7e]|["\\%]/g, "_");
  return `attachment; filename="${plain}"; filename*=UTF-8''${encodeURIComponent(filename).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
};

export const getQuotePdf = operation({
  id: "getQuotePdf",
  method: "GET",
  path: "/quotes/{quoteId}/pdf",
  tag: "Quotes",
  summary: "Download a quote as PDF",
  description: "What the contractor gets. It never shows cost, margin or vendor.",
  access: "read",
  cost: 5,
  params: QuotePath,
  query: RevisionQuery,
  reply: { status: 200, description: "The file", mediaTypes: ["application/pdf"] },
  run: async ({ db, caller, params, query }) => {
    const { quote } = await readQuote(db, caller.organization.id, params.quoteId, query.revision);
    const { quotePdf } = await import("@/server/services/render");
    return {
      file: { content: await quotePdf(quote, caller.organization.brand), type: "application/pdf" },
      headers: { "Content-Disposition": download(quoteFileName(quote, "pdf")) },
    };
  },
});

/** The page carries its own styles and fonts, and nothing in it may run or call out. */
const PAGE_POLICY =
  "default-src 'none'; style-src 'unsafe-inline'; img-src data:; font-src data:; form-action 'none'; sandbox";

export const getQuoteHtml = operation({
  id: "getQuoteHtml",
  method: "GET",
  path: "/quotes/{quoteId}/html",
  tag: "Quotes",
  summary: "Download a quote as a web page",
  description: "One file with everything in it, for a customer portal or an archive. It never shows cost, margin or vendor.",
  access: "read",
  cost: 3,
  params: QuotePath,
  query: RevisionQuery,
  reply: { status: 200, description: "The file", mediaTypes: ["text/html"] },
  run: async ({ db, caller, params, query }) => {
    const { quote } = await readQuote(db, caller.organization.id, params.quoteId, query.revision);
    const { quotePage } = await import("@/server/services/render");
    return {
      file: { content: await quotePage(quote, caller.organization.brand), type: "text/html; charset=utf-8" },
      headers: {
        "Content-Disposition": download(quoteFileName(quote, "html")),
        "Content-Security-Policy": PAGE_POLICY,
      },
    };
  },
});

const LAYOUTS = ERP_LAYOUTS.map((layout) => layout.id) as [string, ...string[]];

export const getErpFile = operation({
  id: "getErpFile",
  method: "GET",
  path: "/quotes/erp",
  tag: "Quotes",
  summary: "Download quotes as an ERP import file",
  description:
    "One row per line, in the layout your ERP reads. Internal: it carries cost. Downloading it does not mark the quotes as released, so send a released event once they are in.",
  access: "read",
  cost: 3,
  query: z.strictObject({
    ids: z
      .string()
      .transform((list) => [...new Set(list.split(",").map((part) => part.trim()).filter(Boolean))])
      .pipe(z.array(QuoteId).min(1).max(100))
      .meta({ description: "Quote numbers with commas between them, up to 100", example: "Q-20001,Q-20002" }),
    layout: z
      .enum(LAYOUTS)
      .default("generic")
      .meta({ description: "Check a layout against your own import settings before the first real load" }),
  }),
  reply: {
    status: 200,
    description: "The file",
    mediaTypes: [...new Set(ERP_LAYOUTS.map((layout) => mediaTypeOf(erpFile([], layout).type)))],
  },
  problems: ["not-found"],
  run: async ({ db, caller, query: { ids, layout: layoutId } }) => {
    const found = await readQuotes(db, caller.organization.id, ids);
    const missing = ids.filter((wanted) => !found.some(({ quote }) => quote.id === wanted));
    if (missing.length > 0) {
      throw new ApiProblem("not-found", `There is no quote ${missing.join(", ")}.`, { extra: { ids: missing } });
    }
    const layout = ERP_LAYOUTS.find((known) => known.id === layoutId)!;
    const { filename, text, type } = erpFile(found.map(({ quote }) => quote), layout);
    return { file: { content: text, type }, headers: { "Content-Disposition": download(filename) } };
  },
});

function mediaTypeOf(contentType: string): string {
  return contentType.split(";")[0].trim();
}

/* ------------------------------------------------------------------ */
/* What happens to it                                                  */
/* ------------------------------------------------------------------ */

const REPORTED = ["sent", "released", "won", "lost"] as const;

/** The same news twice is no news. */
async function noteDown(
  desk: Desk,
  quoteId: string,
  { kind, note }: { kind: (typeof REPORTED)[number]; note?: string },
): Promise<void> {
  const quote = await holdQuote(desk.db, desk.caller.organization.id, quoteId);
  const settled = kind === "won" || kind === "lost";
  const known = settled ? quoteStatus(quote, new Date(0)) === kind : stepsNow(quote).some((e) => e.kind === kind);
  if (known) return;
  await addNews(desk, quote, {
    kind,
    at: desk.now.toISOString(),
    by: desk.caller.by,
    ...(note?.trim() ? { note: note.trim() } : {}),
  });
  await desk.audit(`quote.${kind}`, quoteId, { revision: quote.revision, reported: true });
}

export const postEvent = operation({
  id: "addQuoteEvent",
  method: "POST",
  path: "/quotes/{quoteId}/events",
  tag: "Quotes",
  summary: "Note what happened to a quote",
  description:
    "won and lost settle it. A quote that is lost is not sent to the ERP any more, and when the ERP may have it already, warnings says so. sent and released are for quotes that went out or into the ERP some other way than through this API. The same news twice is noted once.",
  access: "write",
  params: QuotePath,
  body: json(
    z.strictObject({ kind: z.enum(REPORTED), note: block(1000).optional() }).meta({ id: "QuoteNews" }),
    { maxBytes: 16 * KB, example: QUOTE_NEWS },
  ),
  work: "whole",
  reply: onFile,
  run: async (context) => {
    const { quoteId } = context.params;
    await noteDown(context, quoteId, context.body);
    return { body: await quoteAnswer(context, quoteId) };
  },
});

const Address = z.email("Is not an email address").max(254);

export const postSend = operation({
  id: "sendQuote",
  method: "POST",
  path: "/quotes/{quoteId}/send",
  tag: "Quotes",
  summary: "Email a quote",
  description:
    "Sends it from your own address with the PDF attached, and notes that it was sent. Give an Idempotency-Key: repeating the call after a lost connection then never sends a second email. When the email service gives no clear answer, the message is on file as unknown. Sending the same one again, to the same people, uses the same key, so within a day the service does not send it twice.",
  access: "write",
  cost: 10,
  needs: "outbound-email",
  params: QuotePath,
  body: json(
    z
      .strictObject({
        to: z.array(Address).min(1).max(20),
        cc: z.array(Address).max(20).default([]),
        subject: line(300).optional().meta({ description: "Left out, the quote number and the job" }),
        message: block(10_000)
          .optional()
          .meta({ description: "What stands above the quote, as plain text. Left out, a short suggested one." }),
        revision: OnlyRevision,
      })
      .meta({ id: "QuoteEmail" }),
    { example: QUOTE_EMAIL },
  ),
  work: "steps",
  repeatable: true,
  reply: { ...onFile, description: "Sent. The email is first under emails." },
  problems: ["quote-revised", "quote-lost", "quote-expired", "service-refused", "service-unreachable"],
  run: async (context) => {
    const { quoteId } = context.params;
    await emailQuote(context, quoteId, context.body, idempotencyKey(context.request));
    return { body: await quoteAnswer(context, quoteId) };
  },
});

export const postRelease = operation({
  id: "releaseQuote",
  method: "POST",
  path: "/quotes/{quoteId}/release",
  tag: "Quotes",
  summary: "Hand a quote to the ERP",
  description:
    "Posts the quote to ERP_WEBHOOK_URL, signed. Each revision has one delivery id, however often you ask, and the ERP has to take each id once. When it gives no answer, or 408, 425, 429 or 5xx, the delivery is tried again by itself under the same id: after 1, 5 and 30 minutes, then 2, 6, 12 and 24 hours. Once the quote is lost or a revision has replaced it, nothing is sent any more. When the ERP may have it all the same, erp.lastError says so.",
  access: "write",
  cost: 5,
  needs: "erp",
  params: QuotePath,
  body: json(z.strictObject({ revision: OnlyRevision }).meta({ id: "ReleaseOrder" }), {
    optional: true,
    maxBytes: KB,
    example: RELEASE,
  }),
  work: "steps",
  reply: {
    ...onFile,
    description: "The ERP has it",
    also: { status: 202, description: "The ERP has not said yes so far. It is tried again by itself." },
  },
  problems: ["quote-revised", "quote-lost", "quote-expired", "service-refused"],
  run: async (context) => {
    const { quoteId } = context.params;
    const { row } = await releaseQuote(context, quoteId, context.body.revision);
    return { status: row.status === "delivered" ? 200 : 202, body: await quoteAnswer(context, quoteId) };
  },
});
