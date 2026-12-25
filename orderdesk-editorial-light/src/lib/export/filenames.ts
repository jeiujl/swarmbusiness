import type { Quote } from "@/lib/types";

/** Letters any system accepts in a file name, at a length that survives a zip and a mail server. */
export const safeFileName = (text: string): string =>
  text
    .replace(/[\\/:*?"<>|\u0000-\u001f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+|[. ]+$/g, "")
    .slice(0, 90)
    .trim() || "file";

/** "Q-10432 rev 2 Dorsey Mechanical.pdf" */
export function quoteFileName(quote: Pick<Quote, "id" | "revision" | "customer">, extension: string): string {
  const revision = quote.revision > 1 ? ` rev ${quote.revision}` : "";
  return `${safeFileName(`${quote.id}${revision} ${quote.customer.name}`)}.${extension}`;
}

/** "Q-10432", or "Q-10428 to Q-10432, 3 quotes" for several. */
export function quotesName(quotes: Pick<Quote, "id">[]): string {
  if (quotes.length === 1) return quotes[0].id;
  const ids = quotes.map((quote) => quote.id).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return `${ids[0]} to ${ids.at(-1)}, ${quotes.length} quotes`;
}
