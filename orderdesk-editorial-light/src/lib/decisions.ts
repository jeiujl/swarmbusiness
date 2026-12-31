import { isAdded, type AddedLine } from "@/lib/added-lines";
import type { BookIndex } from "@/lib/book";
import { quantity } from "@/lib/format";
import type { Decisions } from "@/lib/order";
import type { DecidedAt, ExceptionTerms, LineDecision, OrderLine, Person, PriceException, Span, Uom } from "@/lib/types";

/**
 * How a choice changes a line, which line it belongs to, and how a price
 * exception is asked and answered. Pure, so the store in the browser and the API
 * on the server follow one set of rules.
 */

/** Decisions that only make sense for the item they were made about. */
const FOR_ONE_ITEM: LineDecision = {
  price: undefined,
  exception: undefined,
  acceptShort: undefined,
  approved: undefined,
};

/**
 * Adds a person's choice to what was decided before. A field set to undefined
 * is taken back. Picking another item drops the price agreed for the old one.
 */
export function applyChange(before: LineDecision | undefined, change: LineDecision): LineDecision {
  const anotherItem = "skuId" in change || "sourced" in change;
  return { ...before, ...(anotherItem ? FOR_ONE_ITEM : null), ...change };
}

export interface Ask {
  price: number;
  reason: string;
}

/** Asks a manager to allow a price under the floor. A manager's own ask is granted at once, on the terms it has now. */
export function askedException(
  person: Pick<Person, "name" | "role">,
  { price, reason }: Ask,
  at: string,
  terms?: ExceptionTerms,
): PriceException {
  const ask = { price, reason, askedBy: person.name, askedAt: at };
  return person.role === "manager"
    ? { ...ask, status: "approved", decidedBy: person.name, decidedAt: at, terms }
    : { ...ask, status: "waiting" };
}

export interface Answer {
  approved: boolean;
  /** What the manager allows instead, when it is not the price asked for. */
  granted?: number;
  note?: string;
}

/** Puts a manager's answer on the line, with what they saw. A yes also sets the price that was allowed. */
export function answeredDecision(
  decision: LineDecision & { exception: PriceException },
  { approved, granted, note }: Answer,
  by: string,
  at: string,
  terms?: ExceptionTerms,
): LineDecision {
  const exception: PriceException = {
    ...decision.exception,
    status: approved ? "approved" : "declined",
    decidedBy: by,
    decidedAt: at,
    granted,
    note,
    terms,
  };
  return {
    ...decision,
    price: approved ? (granted ?? exception.price) : decision.price,
    exception,
  };
}

/* ------------------------------------------------------------------ */
/* Which line a decision belongs to                                    */
/* ------------------------------------------------------------------ */

/**
 * A decision belongs to the words of the customer. The number of a line is only
 * good for one reading: with another catalog a row can become a line, or stop
 * being one, and every number below it is another one then.
 */

/** A text as it is read with one catalog, for one account. */
export interface Reading {
  lines: Pick<OrderLine, "id" | "source" | "qty" | "match">[];
  book: Pick<BookIndex, "sku">;
  customerId: string | null;
  /** Lines put on the order by hand. Their numbers never change. */
  added?: AddedLine[];
}

type ReadLine = Reading["lines"][number];

/** Whether it says anything about the line, beside which one it is. */
export const isDecided = ({ at: _, ...choice }: LineDecision): boolean =>
  Object.values(choice).some((value) => value !== undefined);

export const overlaps = (a: Span, b: Span): boolean => a.start < b.end && a.end > b.start;

const unitOn = ({ match }: ReadLine, { skuId, sourced }: LineDecision, book: Reading["book"]): Uom | undefined =>
  (sourced ?? book.sku(skuId) ?? book.sku(match?.skuId))?.uom;

/** What this decision on this line is about. */
export function readAs(line: ReadLine, decision: LineDecision = {}, { book, customerId }: Reading): DecidedAt {
  const { source, match, qty } = line;
  const uom = unitOn(line, decision, book);
  return { start: source.start, end: source.end, skuId: match?.skuId ?? null, qty, ...(uom && { uom }), customerId };
}

const wordsKey = ({ start, end, skuId, qty }: DecidedAt): string => `${start}-${end}:${skuId ?? ""}:${qty}`;

/** Stands for every line of a text: somebody was done with the order as a whole. */
const wholeText = (length: number, customerId: string | null): DecidedAt => ({ start: 0, end: length, skuId: null, qty: 0, customerId });
const isWhole = ({ start, skuId, qty }: DecidedAt): boolean => start === 0 && skuId === null && qty === 0;

/** The same words, read as the same item and count, and what was picked for them is still to be had. */
function holds({ at, ...decision }: LineDecision, line: ReadLine, reading: Reading): boolean {
  if (!at || (decision.skuId && !reading.book.sku(decision.skuId))) return false;
  const now = readAs(line, decision, reading);
  return wordsKey(at) === wordsKey(now) && (!at.uom || !now.uom || at.uom === now.uom);
}

/** Why somebody has to look at a line again. */
export interface Again {
  /** In whole sentences, for the line itself. */
  message: string;
  /** False when nobody decided on these words, only on the order they are in. */
  isOwn: boolean;
  because: "catalog" | "account";
}

export interface Placed {
  /** By the number each line has now. */
  decisions: Decisions;
  /** About words that are no line now, or that mean something else. They count for nothing, and are kept because the words may come back. */
  behind: LineDecision[];
  /** The lines somebody has to look at again. */
  again: Map<string, Again>;
}

const said = ({ skuId, qty }: Pick<DecidedAt, "skuId" | "qty">, { book }: Reading): string =>
  skuId ? `${quantity(qty)} of ${book.sku(skuId)?.mpn ?? skuId}` : "something we do not carry";

function whyAgain(line: ReadLine, { at, skuId }: LineDecision, reading: Reading): string {
  const now = readAs(line, {}, reading);
  if (wordsKey(at!) !== wordsKey(now)) {
    const [then, today] = [said(at!, reading), said(now, reading)];
    return then === today
      ? "When this was decided on, other words belonged to the line."
      : `When this was decided on, it read as ${then}. Now it reads as ${today}.`;
  }
  return skuId && !reading.book.sku(skuId)
    ? `The item that was picked for this, ${skuId}, is not in the catalog any more.`
    : "When this was decided on, the item was sold in another unit.";
}

/**
 * Puts each decision on the line its words are now. One whose words mean
 * something else stays behind, and the line asks to be looked at again.
 */
export function place(stored: Decisions, reading: Reading): Placed {
  const { lines, customerId, added = [] } = reading;
  const bySpan = new Map<string, ReadLine[]>();
  const spanKey = ({ start, end }: Span) => `${start}-${end}`;
  for (const line of lines) bySpan.set(spanKey(line.source), [...(bySpan.get(spanKey(line.source)) ?? []), line]);

  const decisions: Decisions = {};
  const behind: LineDecision[] = [];
  for (const [key, decision] of Object.entries(stored)) {
    const { at } = decision;
    if (isAdded({ id: key })) decisions[key] = decision;
    if (!at) continue;
    const line = bySpan.get(spanKey(at))?.find((one) => !decisions[one.id] && holds(decision, one, reading));
    if (line) decisions[line.id] = decision;
    else behind.push(decision);
  }

  const again = new Map<string, Again>();
  const ask = (span: Span, saying: (line: ReadLine) => Again) => {
    for (const line of lines) if (!decisions[line.id] && overlaps(line.source, span)) again.set(line.id, saying(line));
  };
  const because = (at: DecidedAt) => (at.customerId === customerId ? "catalog" : "account");
  // What somebody said about the very words comes last, because it says more than the rest.
  const own = behind.filter(isDecided).sort((a, b) => Number(isWhole(b.at!)) - Number(isWhole(a.at!)));
  for (const { span, wasUnread } of added) {
    if (span && wasUnread) ask(span, () => ({ message: "These words were added by hand, and now they are read as a line as well.", isOwn: true, because: "catalog" }));
  }
  for (const decision of own) {
    const at = decision.at!;
    const isOwn = !isWhole(at);
    ask(at, (line) => ({
      message: isOwn ? whyAgain(line, decision, reading) : "This line is new, or reads differently, since the order was worked on.",
      isOwn,
      because: because(at),
    }));
  }
  return { decisions, behind, again };
}

/** Decisions as they are stored: each with the words it is about, and those left behind under theirs. */
export function kept({ decisions, behind }: Pick<Placed, "decisions" | "behind">, reading: Reading): Decisions {
  const lines = new Map(reading.lines.map((line) => [line.id, line]));
  const own = Object.entries(decisions).flatMap(([id, decision]): [string, LineDecision][] => {
    if (isAdded({ id })) return [[id, decision]];
    const line = lines.get(id);
    if (!line) return [];
    const at = readAs(line, decision, reading);
    const isKnown = decision.at && wordsKey(decision.at) === wordsKey(at) && decision.at.uom === at.uom && decision.at.customerId === at.customerId;
    return [[id, isKnown ? decision : { ...decision, at }]];
  });
  const taken = new Set(own.flatMap(([, { at }]) => (at ? [wordsKey(at)] : [])));
  return Object.fromEntries([
    ...own,
    ...behind.map((decision): [string, LineDecision] => [wordsKey(decision.at!), decision]).filter(([key]) => !taken.has(key)),
  ]);
}

/** What was decided on some words before somebody answered a question about them. */
export interface Before {
  at: DecidedAt;
  /** Undefined when it was nothing. */
  decision: LineDecision | undefined;
}

/** Takes back what was decided on these words since, wherever they stand now. */
export function putBack({ decisions, behind }: Pick<Placed, "decisions" | "behind">, before: Before[], reading: Reading): Pick<Placed, "decisions" | "behind"> {
  const now = { ...decisions };
  let left = behind;
  for (const { at, decision } of before) {
    const line = reading.lines.find((one) => wordsKey(readAs(one, {}, reading)) === wordsKey(at));
    left = left.filter((one) => wordsKey(one.at!) !== wordsKey(at));
    if (!line) left = decision ? [...left, { ...decision, at }] : left;
    else if (decision) now[line.id] = decision;
    else delete now[line.id];
  }
  return { decisions: now, behind: left };
}

/** The decisions of an order that is filed. What is no line now, and is one when it is revised, was not on the quote. */
export const keptAsFiled = (decisions: Decisions, reading: Reading, length: number): Decisions =>
  kept({ decisions, behind: [{ approved: true, at: wholeText(length, reading.customerId) }] }, reading);

/**
 * Decisions from before their words were kept, by the reading they were made
 * with. When nobody has that any more they may be about any line of the text,
 * which is length long.
 */
export function dated(stored: Decisions, readThen: () => Reading | null, length: number): Decisions {
  if (Object.entries(stored).every(([id, { at }]) => at || isAdded({ id }))) return stored;
  const then = readThen();
  return Object.fromEntries(
    Object.entries(stored).map(([id, decision]): [string, LineDecision] => {
      if (decision.at || isAdded({ id })) return [id, decision];
      const line = then?.lines.find((one) => one.id === id);
      return [id, { ...decision, at: line ? readAs(line, decision, then!) : wholeText(length, then?.customerId ?? null) }];
    }),
  );
}

/** Past this many, a list of numbers says less than how many there are. */
const MOST_NAMED = 6;

const linesAt = (at: number[]): string =>
  at.length === 1 ? `line ${at[0]}` : at.length > MOST_NAMED ? `${at.length} lines` : `lines ${at.slice(0, -1).join(", ")} and ${at.at(-1)}`;

/** The same for the order as a whole. lines are all that are on it, in order. Undefined when there is nothing to look at. */
export function sayAgain(again: Placed["again"], lines: Pick<OrderLine, "id">[]): string | undefined {
  const at = lines.flatMap(({ id }, i) => (again.has(id) ? [i + 1] : []));
  if (at.length === 0) return undefined;
  const reasons = [...again.values()];
  const what = reasons.some(({ because }) => because === "account") ? "account" : "catalog";
  const them = at.length === 1 ? "it" : "them";
  return reasons.every(({ isOwn }) => isOwn)
    ? `The ${what} changed since you decided on ${linesAt(at)}. Look at ${them} again.`
    : `The ${what} changed since you worked on this order. Look at ${linesAt(at)} again.`;
}

/** The reading with a question on every line that has to be looked at again. */
export const asking = <T extends { lines: OrderLine[] }>(read: T, again: Placed["again"]): T =>
  again.size === 0
    ? read
    : {
        ...read,
        lines: read.lines.map((line) => {
          const why = again.get(line.id);
          return why ? { ...line, issues: [...line.issues, { code: "look-again" as const, severity: "check" as const, message: why.message }] } : line;
        }),
      };
