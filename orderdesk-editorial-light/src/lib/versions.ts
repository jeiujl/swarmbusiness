import { money, shortDate } from "@/lib/format";
import { reachesCustomer, seenByCustomer } from "@/lib/quotes";
import type { Quote, QuoteEvent } from "@/lib/types";

/**
 * Every version of a quote stays as it was filed. The newest is the quote on file.
 * The ones it replaced are kept beside it, each with what had happened to it until
 * then, so what a customer holds in his hand can always be looked up.
 */

const isFiling = ({ kind }: QuoteEvent): boolean => kind === "approved" || kind === "revised";

/** Every version there is, the oldest first and the one that counts last. */
export const versionsOf = (quote: Quote, earlier: Quote[] = []): Quote[] => [
  ...earlier.filter(({ revision }) => revision < quote.revision).sort((a, b) => a.revision - b.revision),
  quote,
];

export const versionAt = (versions: Quote[], revision: number): Quote | null =>
  versions.find((version) => version.revision === revision) ?? null;

/** Where one of the versions opens. The one that counts has the plain address. */
export const versionHref = (quote: Pick<Quote, "id" | "revision">, { revision }: Pick<Quote, "revision">): string =>
  `/quotes/${quote.id}${revision === quote.revision ? "" : `?revision=${revision}`}`;

/** The newest version that reached the customer. Null when nothing has gone out. */
export const inHandOf = (versions: Quote[]): Quote | null => versions.findLast(seenByCustomer) ?? null;

/** What a customer goes by while the newest version has not gone out. Null when that is what they have, or when they have none. */
export function stillHave(versions: Quote[]): string | null {
  const theirs = inHandOf(versions);
  const newest = versions[versions.length - 1];
  if (!theirs || theirs === newest) return null;
  const { kind, at } = theirs.events.findLast(reachesCustomer)!;
  const which = `revision ${theirs.revision}, ${money(theirs.totals.total)}`;
  const said = kind === "sent" ? `They have ${which}, sent ${shortDate(at)}.` : `They said ${kind === "won" ? "yes" : "no"} to ${which}, on ${shortDate(at)}.`;
  return `${said} Revision ${newest.revision} has not gone out.`;
}

/** Which version an approval filed. Null for anything else that happened. */
export function filedBy(event: QuoteEvent, { events }: Pick<Quote, "events">): number | null {
  if (!isFiling(event)) return null;
  return events.filter(isFiling).indexOf(event) + 1 || null;
}

/** What the version came to that an approval filed. Null when that version was not kept. */
export function sumOf(event: QuoteEvent, versions: Quote[]): number | null {
  const revision = filedBy(event, versions[versions.length - 1]);
  return revision === null ? null : (versionAt(versions, revision)?.totals.total ?? null);
}
