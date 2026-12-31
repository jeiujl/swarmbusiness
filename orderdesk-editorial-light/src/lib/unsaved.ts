import { nextQuoteId, numberOf } from "@/lib/desk";
import type { Saved } from "@/lib/store";
import type { Quote, QuoteEvent } from "@/lib/types";

/**
 * A full browser lets a tab get ahead of what is saved. When another tab then
 * gets something saved, both hold news. The desk is put together entry by entry:
 * what this tab changed since the two last agreed stays, and the rest is theirs.
 *
 * An entry this tab has not touched is the very object that was saved, so
 * comparing objects is enough to know.
 */

/** New and changed entries stand first, as they always do. What was taken away here stays away. */
function lists<T extends { id: string }>(saved: T[], mine: T[], theirs: T[]): T[] {
  const before = new Map(saved.map((entry) => [entry.id, entry]));
  const here = new Set(mine.map(({ id }) => id));
  const changed = mine.filter((entry) => before.get(entry.id) !== entry);
  const isChanged = new Set(changed.map(({ id }) => id));
  return [...changed, ...theirs.filter(({ id }) => !isChanged.has(id) && (here.has(id) || !before.has(id)))];
}

function records<T>(saved: Record<string, T>, mine: Record<string, T>, theirs: Record<string, T>): Record<string, T> {
  const next = { ...theirs };
  for (const key of new Set([...Object.keys(saved), ...Object.keys(mine)])) {
    if (mine[key] === saved[key]) continue;
    if (key in mine) next[key] = mine[key];
    else delete next[key];
  }
  return next;
}

/** Nothing that happened to a quote is lost, whoever wrote it down. */
function histories(saved: Saved["events"], mine: Saved["events"], theirs: Saved["events"]): Saved["events"] {
  const next: Saved["events"] = {};
  for (const id of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const isKnown = ({ kind, at }: QuoteEvent) => saved[id]?.some((event) => event.kind === kind && event.at === at);
    const all = [...(mine[id] ?? []), ...(theirs[id] ?? []).filter((event) => !isKnown(event))];
    if (all.length > 0) next[id] = all.sort((a, b) => a.at.localeCompare(b.at));
  }
  return next;
}

const isSameQuote = (a: Quote, b: Quote) => a.createdAt === b.createdAt && a.rfqId === b.rfqId;

/** Gives a quote filed here the next free number when another tab has filed a different one under the same. */
function withOwnNumbers(saved: Saved, mine: Saved, theirs: Saved): Saved {
  const known = new Set(saved.quotes.map(({ id }) => id));
  const doubled = mine.quotes.filter((quote) => !known.has(quote.id) && theirs.quotes.some((other) => other.id === quote.id && !isSameQuote(quote, other)));
  if (doubled.length === 0) return mine;

  const given = [...mine.quotes, ...theirs.quotes].map(({ id }) => id).concat(Object.keys(theirs.renumbered));
  let lastNumber = Math.max(mine.lastNumber, theirs.lastNumber);
  const moved = new Map<string, string>();
  // Oldest first, so they keep their order.
  for (const { id } of doubled.reverse()) {
    const now = nextQuoteId(lastNumber, given);
    moved.set(id, now);
    lastNumber = numberOf(now);
  }
  const now = (id: string) => moved.get(id) ?? id;
  const under = <T>(record: Record<string, T>) => Object.fromEntries(Object.entries(record).map(([id, entry]) => [now(id), entry]));
  return {
    ...mine,
    lastNumber,
    quotes: mine.quotes.map((quote) => (moved.has(quote.id) ? { ...quote, id: now(quote.id), formerIds: [...(quote.formerIds ?? []), quote.id] } : quote)),
    events: under(mine.events),
    earlier: under(mine.earlier),
    work: Object.fromEntries(
      Object.entries(mine.work).map(([docId, work]) => [docId, work.quoteId && moved.has(work.quoteId) ? { ...work, quoteId: now(work.quoteId) } : work]),
    ),
  };
}

const isUntouched = ({ docs, work, quotes, events }: Saved) => docs.length + quotes.length + Object.keys(work).length + Object.keys(events).length === 0;

/** saved is what this tab last saw saved, mine what it holds, and theirs what is saved by now. */
export function withUnsaved(saved: Saved, mine: Saved, theirs: Saved): Saved {
  // Somebody has reset the demo, and that goes for this tab as well.
  if (isUntouched(theirs) && !isUntouched(saved)) return theirs;

  const own = withOwnNumbers(saved, mine, theirs);
  const work = records(saved.work, own.work, theirs.work);
  for (const [docId, one] of Object.entries(theirs.work)) {
    // An order that was filed over there is filed.
    if (one.approved && !saved.work[docId]?.approved) work[docId] = one;
  }
  return {
    docs: lists(saved.docs, own.docs, theirs.docs),
    work,
    quotes: lists(saved.quotes, own.quotes, theirs.quotes),
    events: histories(saved.events, own.events, theirs.events),
    earlier: records(saved.earlier, own.earlier, theirs.earlier),
    renumbered: records(saved.renumbered, own.renumbered, theirs.renumbered),
    lastNumber: Math.max(own.lastNumber, theirs.lastNumber),
    floors: records(saved.floors, own.floors, theirs.floors),
    brand: own.brand === saved.brand ? theirs.brand : own.brand,
    personId: own.personId,
    views: lists(saved.views, own.views, theirs.views),
  };
}
