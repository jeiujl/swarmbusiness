import { clockTime, count, shortDate } from "@/lib/format";
import type { Quote, QuoteEvent, QuoteStatus } from "@/lib/types";

/** Whether they took it or turned it down. Null while neither is on file. */
export function settledAs({ events }: Pick<Quote, "events">): "won" | "lost" | null {
  const outcome = events.findLast((e) => e.kind === "won" || e.kind === "lost");
  // Revising after an outcome puts the quote back in play.
  const revised = events.findLast((e) => e.kind === "revised");
  return outcome && !(revised && revised.at > outcome.at) ? (outcome.kind as "won" | "lost") : null;
}

/** Where a quote stands today, read from what has happened to it. */
export function quoteStatus(quote: Quote, now: Date): QuoteStatus {
  const settled = settledAs(quote);
  if (settled) return settled;
  if (now > new Date(quote.validUntil)) return "expired";
  const revised = quote.events.findLast((e) => e.kind === "revised");
  const current = revised ? quote.events.slice(quote.events.indexOf(revised)) : quote.events;
  return current.some((e) => e.kind === "sent") ? "sent" : "open";
}

export const QUOTE_STATUS_LABEL: Record<QuoteStatus, string> = {
  open: "Not sent",
  sent: "Sent",
  won: "Won",
  lost: "Lost",
  expired: "Expired",
};

/** From here on the customer has the quote: it was sent, or they answered it. */
export const reachesCustomer = ({ kind }: QuoteEvent): boolean => kind === "sent" || kind === "won" || kind === "lost";

/** Has the customer got this quote as it is now? An earlier revision they were sent is not it. */
export function seenByCustomer({ events }: Pick<Quote, "events">): boolean {
  const filed = events.findLastIndex(({ kind }) => kind === "approved" || kind === "revised");
  return events.slice(filed + 1).some(reachesCustomer);
}

/**
 * The live connection took it, as its note says. Without one, or with the name
 * of a layout, somebody saved the file and the import is still up to them.
 */
export const isLiveRelease = ({ note = "" }: Pick<QuoteEvent, "note">): boolean => /^(?:Sent to the ERP|ERP reference)\b/.test(note);

/** What to say where an ERP file is made for orders that already went that way, in this revision or an earlier one. */
export function orderWrittenBefore(quotes: Quote[]): string | null {
  const written = quotes.flatMap(({ events }) => events.findLast(({ kind }) => kind === "released") ?? []);
  if (written.length === 0) return null;
  if (quotes.length === 1) {
    const [{ at }] = written;
    return `Already written on ${shortDate(at)}, ${clockTime(at)}. This one replaces it.`;
  }
  const these = written.length === quotes.length ? "All of these orders were" : `${count(written.length)} of these orders ${written.length === 1 ? "was" : "were"}`;
  return `${these} already written. This file replaces ${written.length === 1 ? "it" : "them"}.`;
}

/** News about this revision as it is now, and not about one it has replaced. */
const isOfNow = ({ revision }: QuoteEvent): boolean => revision === undefined;

/** The steps of the revision that counts: its approval, and whatever happened to it since. */
export const stepsNow = ({ events }: Pick<Quote, "events">): QuoteEvent[] =>
  events.slice(Math.max(0, events.findLastIndex(({ kind }) => kind === "revised" || kind === "approved"))).filter(isOfNow);

/** For an order whose earlier revision went to the ERP: what has to happen to that file, or what has happened. */
export function erpFileReplaced({ events }: Quote): string | null {
  const filed = events.findLastIndex(({ kind }) => kind === "revised");
  const written = events.filter(({ kind }) => kind === "released");
  const isBefore = (event: QuoteEvent) => events.indexOf(event) < filed || !isOfNow(event);
  const [before, now] = [written.findLast(isBefore), written.findLast((event) => !isBefore(event))];
  if (!before) return null;
  const at = (event: QuoteEvent) => `${shortDate(event.at)}, ${clockTime(event.at)}`;
  const [was, is] = [isLiveRelease(before), now && isLiveRelease(now)];
  if (now) return `${is ? "Written to the ERP" : "ERP file saved"} on ${at(now)}. It replaces the one from ${at(before)}.`;
  return was
    ? `An earlier revision went to the ERP on ${at(before)}. This one has to replace it there.`
    : `An ERP file of an earlier revision was saved on ${at(before)}. A new one replaces it.`;
}

/** Has this revision been written to the ERP import file? */
export function isReleased(quote: Quote): boolean {
  return stepsNow(quote).some(({ kind }) => kind === "released");
}

/** Minutes from the request arriving to the quote being approved. */
export const turnaroundMinutes = (quote: Quote): number =>
  Math.max(0, (Date.parse(quote.createdAt) - Date.parse(quote.receivedAt)) / 60_000);
