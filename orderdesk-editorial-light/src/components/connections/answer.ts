import type { z } from "zod";
import type { Known } from "@/components/connections/request";
import { count, decimal, longDate, money, plural } from "@/lib/format";
import type * as Schemas from "@/server/api/schemas";

/** What came back, what it tells the next call, and what it comes down to in words. */

export interface Answer {
  status: number;
  ms: number;
  bytes: number;
  /** Undefined when the answer is not JSON. */
  json: unknown;
  /** The answer as text, unless it is a file that is not text. */
  text: string | null;
  file: { name: string; blob: Blob } | null;
  requestId: string | null;
  /** What the key may still spend this minute. */
  left: number | null;
  /** The server had seen this Idempotency-Key and repeated its first answer. */
  repeated: boolean;
}

type Order = z.output<typeof Schemas.Order>;
type Reading = z.output<typeof Schemas.Reading>;
type QuoteOnFile = z.output<typeof Schemas.QuoteOnFile>;

/** The file's name out of a Content-Disposition header. */
function fileNameIn(header: string | null): string | null {
  const encoded = /filename\*=UTF-8''([^;]+)/i.exec(header ?? "")?.[1];
  if (encoded) return decodeURIComponent(encoded);
  return /filename="([^"]+)"/i.exec(header ?? "")?.[1] ?? null;
}

export async function readAnswer(response: Response, elapsed: () => number): Promise<Answer> {
  const blob = await response.blob();
  const ms = elapsed();
  const { headers, status } = response;
  const type = (headers.get("content-type") ?? "").split(";")[0];
  const isText = /json$|^text\//.test(type);
  const text = isText ? await blob.text() : null;
  const name = fileNameIn(headers.get("content-disposition"));
  const number = (header: string) => (headers.has(header) ? Number(headers.get(header)) : null);
  return {
    status,
    ms,
    bytes: blob.size,
    json: text !== null && type.endsWith("json") ? JSON.parse(text) : undefined,
    text,
    file: name ? { name, blob } : null,
    requestId: headers.get("x-request-id"),
    left: number("ratelimit-remaining"),
    repeated: headers.get("idempotent-replayed") === "true",
  };
}

/* ------------------------------------------------------------------ */
/* For the next call                                                   */
/* ------------------------------------------------------------------ */

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isOrder = (json: unknown): json is Order => isObject(json) && "document" in json && "exceptions" in json;
const isQuote = (json: unknown): json is QuoteOnFile => isObject(json) && isObject(json.quote);

const quoteIds = (id: string): Known => ({ quoteId: id, ids: id });

/** What the first row of a list is called by the calls that take it. */
const FIRST_OF: Record<string, (row: Record<string, string>) => Known> = {
  listDocuments: ({ id, orderId }) => ({ documentId: id, orderId }),
  listExceptions: ({ id, orderId, lineId }) => ({ exceptionId: id, orderId, lineId }),
  listQuotes: ({ id }) => quoteIds(id),
  listItems: ({ id }) => ({ itemId: id }),
  listCustomers: ({ id }) => ({ customerId: id }),
};

export function learnFrom(callId: string, json: unknown): Known {
  if (isOrder(json)) {
    // A line that waits for somebody is the one to try things on. Otherwise stay where we were.
    const open = json.lines.find((line) => line.sku && !line.ready && !line.removed);
    const line = open ?? (callId === "createDocument" ? json.lines[0] : undefined);
    const asked = json.exceptions.find(({ status }) => status === "waiting") ?? json.exceptions[0];
    return {
      orderId: json.id,
      documentId: json.document.id,
      ...(line ? { lineId: line.id } : {}),
      ...(asked ? { exceptionId: asked.id } : {}),
      ...(json.quoteId ? quoteIds(json.quoteId) : {}),
    };
  }
  if (isQuote(json)) return { ...quoteIds(json.quote.id), ...(json.orderId ? { orderId: json.orderId } : {}) };
  if (!isObject(json)) return {};
  if (callId === "createKey" && isObject(json.key)) return { keyId: String(json.key.id) };
  const first = Array.isArray(json.data) ? json.data[0] : undefined;
  return (first && FIRST_OF[callId]?.(first)) ?? {};
}

/* ------------------------------------------------------------------ */
/* In words                                                            */
/* ------------------------------------------------------------------ */

function standing({ readiness, lines }: Pick<Reading, "readiness" | "lines">): string {
  const verb = (n: number, one: string, many: string) => `${plural(n, "line")} ${n === 1 ? one : many}`;
  switch (readiness.kind) {
    case "ready": {
      const unknown = lines.filter(({ sku, removed }) => !sku && !removed).length;
      if (unknown === 0) return "Every line is ready.";
      return `${verb(unknown, "matches", "match")} nothing in the catalog and will be listed as not quoted. The rest is ready.`;
    }
    case "fixes":
      return `${verb(readiness.count, "has a fix", "have fixes")} ready to accept.`;
    case "look":
      return `${verb(readiness.lineIds.length, "needs", "need")} a person to look at ${readiness.lineIds.length === 1 ? "it" : "them"}.`;
    case "waiting":
      return `${verb(readiness.lineIds.length, "waits", "wait")} for a manager.`;
    case "empty":
      return lines.length === 0 ? "No line was found in it." : "Nothing in it can be quoted.";
  }
}

const summed = (order: Reading): string =>
  `${plural(order.lines.length, "line")} for ${order.customer.name ?? "nobody on file"}, ${money(order.totals.total)} in all. ${standing(order)}`;

function accepted(order: Order): string {
  const line = order.lines.findLast(({ approved, substituted }) => approved && substituted);
  if (!line?.sku) return `Accepted. ${standing(order)}`;
  return `${line.sku.brand} ${line.sku.mpn} takes the place of “${line.source.text}”. ${standing(order)}`;
}

/** "812 bytes", "16 KB", "1.2 MB" */
export function fileSize(bytes: number): string {
  if (bytes < 1000) return plural(bytes, "byte");
  if (bytes < 1_000_000) return `${count(bytes / 1000)} KB`;
  return `${decimal(bytes / 1_000_000)} MB`;
}

const nameOf = ({ quote: { id, revision } }: QuoteOnFile): string =>
  `Quote ${id}${revision > 1 ? `, revision ${revision},` : ""}`;

const onFile = (found: QuoteOnFile): string =>
  `${nameOf(found)} for ${found.quote.customer.name} comes to ${money(found.quote.totals.total)} and is good until ${longDate(found.quote.validUntil)}.`;

function released(found: QuoteOnFile): string {
  const { erp } = found;
  if (erp?.status === "delivered") return `The ERP has it${erp.reference ? `, as ${erp.reference}` : ""}.`;
  return `The ERP did not take it. ${erp?.nextAttemptAt ? "The server will try again by itself." : "Release it again once that is fixed."}`;
}

/** One of what a list holds, and many. */
const LISTED: Record<string, [one: string, many: string]> = {
  listDocuments: ["request", "requests"],
  listExceptions: ["price below its floor", "prices below their floor"],
  listQuotes: ["quote", "quotes"],
  listItems: ["item", "items"],
  listCustomers: ["account", "accounts"],
  listMarginRules: ["margin rule", "margin rules"],
  listKeys: ["key", "keys"],
  listPeople: ["person", "people"],
  listChanges: ["change", "changes"],
};

function listed(callId: string, data: unknown[], more: boolean): string {
  const [one, many] = LISTED[callId];
  if (data.length === 0) return `There are no ${many} to list.`;
  return `${plural(data.length, one, many)}${more ? " on this page, and there are more" : ""}.`;
}

/** One sentence for the person reading along. Null when the answer speaks for itself. */
export function inWords(callId: string, { json, file, status }: Answer): string | null {
  if (status >= 400) return null;
  if (status === 204) return "Done. There is nothing to show.";
  if (file) return `The file is ${file.name}.`;
  if (callId === "parse") return `${summed(json as Reading)} Nothing was kept.`;
  if (callId === "createDocument") return `Filed. ${summed(json as Order)}`;
  if (callId === "acceptLine") return accepted(json as Order);
  if (isOrder(json)) return summed(json);
  if (callId === "releaseQuote") return released(json as QuoteOnFile);
  if (callId === "sendQuote") return `Sent to ${(json as QuoteOnFile).emails[0].to.join(" and ")}.`;
  if (isQuote(json)) return onFile(json);
  if (callId === "createKey") return "The token is what a program sends. It is shown this once, so copy it now.";
  if (isObject(json) && Array.isArray(json.data) && LISTED[callId]) return listed(callId, json.data, Boolean(json.next));
  return null;
}
