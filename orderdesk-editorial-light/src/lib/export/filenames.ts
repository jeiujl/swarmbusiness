import { nameOnPaper } from "@/lib/export/ship-to";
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

/** "Q-10432", and "Q-10432 rev 2" from the second revision on */
const revisionName = ({ id, revision }: Pick<Quote, "id" | "revision">): string => (revision > 1 ? `${id} rev ${revision}` : id);

/** "Q-10432 rev 2 Dorsey Mechanical.pdf" */
export function quoteFileName(quote: Pick<Quote, "id" | "revision" | "customer" | "contact">, extension: string): string {
  return `${safeFileName(`${revisionName(quote)} ${nameOnPaper(quote)}`)}.${extension}`;
}

/** "Q-10432 rev 2", or "Q-10428 to Q-10432, 3 quotes" for several. */
export function quotesName(quotes: Pick<Quote, "id" | "revision">[]): string {
  if (quotes.length === 1) return revisionName(quotes[0]);
  const ids = quotes.map((quote) => quote.id).sort((a, b) => a.localeCompare(b, "en", { numeric: true }));
  return `${ids[0]} to ${ids.at(-1)}, ${quotes.length} quotes`;
}
