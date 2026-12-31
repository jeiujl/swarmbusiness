import { dateLabel, money } from "@/lib/format";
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
export const inHandOf = <T extends Pick<Quote, "events">>(versions: T[]): T | null => versions.findLast(seenByCustomer) ?? null;

/** The number of that version, read from what has happened to the quote. */
export function revisionInHand({ events }: Pick<Quote, "events">): number | null {
  const out = events.findLastIndex((event) => reachesCustomer(event) && event.revision === undefined);
  return out < 0 ? null : events.slice(0, out).filter(isFiling).length || null;
}

/** What there is, for whoever asks for a version that was never filed. */
export const whichThereAre = (revisions: number[]): string =>
  revisions.length === 1
    ? `There is only revision ${revisions[0]}.`
    : `There are revisions ${revisions.slice(0, -1).join(", ")} and ${revisions.at(-1)}.`;

/**
 * What one version had gone through when the next one replaced it, read from the
 * whole history. News that came later and is about this version belongs to it as well.
 */
export function eventsOf({ revision: newest, events }: Pick<Quote, "revision" | "events">, revision: number): QuoteEvent[] {
  if (revision >= newest) return events;
  const filings = events.flatMap((event, i) => (isFiling(event) ? [i] : []));
  const replaced = filings.at(revision - newest);
  if (replaced === undefined) return [];
  const late = events.slice(replaced).flatMap(({ revision: about, ...event }) => (about === revision ? [event] : []));
  return [...events.slice(0, replaced), ...late];
}

/** "revision 1, $182.35". The number stays with its word when the row breaks. */
const withSum = ({ revision, totals }: Quote): string => `revision\u00a0${revision}, ${money(totals.total)}`;

/** What a customer goes by while the newest version has not gone out. Null when that is what they have, or when they have none. */
export function stillHave(versions: Quote[], now: Date): string | null {
  const theirs = inHandOf(versions);
  const newest = versions[versions.length - 1];
  if (!theirs || theirs === newest) return null;
  const { kind, at } = theirs.events.findLast(reachesCustomer)!;
  const which = withSum(theirs);
  const day = dateLabel(at, now);
  const said = kind === "sent" ? `They have ${which}, sent ${day}.` : `They said ${kind === "won" ? "yes" : "no"} to ${which}, on ${day}.`;
  return `${said} Revision\u00a0${newest.revision} has not gone out.`;
}

/**
 * Why a yes may be about an earlier version than the one it would order: their
 * words speak of it, or it is the one they had when they wrote. Null otherwise.
 */
export function earlierMeant(versions: Quote[], { named, wrote }: { named: number | "earlier" | null; wrote: string | null }): string | null {
  const newest = versions[versions.length - 1];
  const before = versions.slice(0, -1);
  const theirs = named === "earlier" ? before.at(-1) : before.find(({ revision }) => revision === named);
  if (theirs) return `They speak of ${withSum(theirs)}.`;
  if (named !== null || wrote === null || wrote >= newest.createdAt) return null;
  const had = before.findLast(({ events }) => events.some((event) => reachesCustomer(event) && event.at <= wrote));
  return had ? `They wrote before revision\u00a0${newest.revision} was approved, and had ${withSum(had)}.` : null;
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
