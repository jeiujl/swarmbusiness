import { nextAddedId, type AddedLine } from "@/lib/added-lines";
import type { Decisions } from "@/lib/order";
import type { ExpectedLine, OrderLine, Span } from "@/lib/types";

/**
 * What the rep put right before a past request went out. The ledger holds what
 * was really ordered, so where our reading of an old request is off, the answer
 * key next to it says what the person changed, and it counts as their work like
 * any other decision. A request that is still open never comes through here.
 */
export interface Corrections {
  decisions: Decisions;
  /** Lines we passed over. */
  added: AddedLine[];
  /** The price they named, or null for none, on the lines where we read it differently. */
  named: Map<string, number | null>;
}

const overlap = (a: Span, b: Span) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));

function accepts({ skuId, alsoAcceptable = [] }: ExpectedLine, line: OrderLine): boolean {
  const match = line.match?.skuId;
  if (skuId === null) return match === undefined;
  return match === skuId || (match !== undefined && alsoAcceptable.includes(match));
}

/** Where each line of the key stands in the text. The key is in the order of the text. */
function spansOf(text: string, key: ExpectedLine[]): (Span | null)[] {
  let from = 0;
  return key.map(({ text: words }) => {
    const ahead = text.indexOf(words, from);
    const start = ahead >= 0 ? ahead : text.indexOf(words);
    if (start < 0) return null;
    from = start + words.length;
    return { start, end: from };
  });
}

/** Which line of the key each of our lines answers. Item and count say more than the words around them. */
function paired(
  key: ExpectedLine[],
  spans: (Span | null)[],
  lines: OrderLine[],
): Map<OrderLine, ExpectedLine> {
  const options = key.flatMap((wanted, k) => {
    const span = spans[k];
    if (!span) return [];
    return lines.flatMap((line) => {
      const told = line.source.parts.filter(({ kind }) => kind === "item" || kind === "qty");
      const onWords = told.reduce((sum, part) => sum + overlap(span, part), 0);
      const onLine = overlap(span, line.source);
      if (told.length > 0 ? onWords === 0 : onLine === 0) return [];
      return [{ wanted, line, score: onWords * 4 + onLine + (accepts(wanted, line) ? 0.5 : 0) }];
    });
  });
  const pairs = new Map<OrderLine, ExpectedLine>();
  const answered = new Set<ExpectedLine>();
  for (const { wanted, line } of options.sort((a, b) => b.score - a.score)) {
    if (pairs.has(line) || answered.has(wanted)) continue;
    pairs.set(line, wanted);
    answered.add(wanted);
  }
  return pairs;
}

export function correctionsFor(
  text: string,
  key: ExpectedLine[],
  lines: OrderLine[],
  by: string,
): Corrections {
  const spans = spansOf(text, key);
  const pairs = paired(key, spans, lines);
  const decisions: Decisions = {};
  const named: Corrections["named"] = new Map();
  for (const line of lines) {
    const wanted = pairs.get(line);
    // Not in our catalog, and bought in for them.
    if (wanted?.sourced) {
      const { sourced, qty } = wanted;
      decisions[line.id] = { ...(line.leftOff && { removed: false }), sourced, ...(line.qty !== qty && { qty }) };
      continue;
    }
    // Nobody ordered this, or it is something we do not carry.
    if (!wanted || (wanted.skuId === null && line.match)) {
      decisions[line.id] = { removed: true };
      continue;
    }
    // Their words seemed to take it back, and it went out all the same.
    if (line.leftOff) decisions[line.id] = { removed: false };
    if (wanted.skuId === null) continue;
    const rightItem = accepts(wanted, line);
    // An item that would do as well may be sold in another unit, so its own count stands.
    const rightCount = line.qty === wanted.qty || (rightItem && line.match?.skuId !== wanted.skuId);
    if (!rightItem || !rightCount) {
      decisions[line.id] = {
        ...decisions[line.id],
        ...(rightItem ? {} : { skuId: wanted.skuId }),
        // The count on another item would be worked out again from the words.
        ...(rightItem && rightCount ? {} : { qty: wanted.qty }),
      };
    }
    const { requestedPrice = null } = wanted;
    if (line.requestedPrice !== requestedPrice) named.set(line.id, requestedPrice);
  }

  const answered = new Set(pairs.values());
  const added: AddedLine[] = [];
  key.forEach((wanted, k) => {
    const { skuId, qty, requestedPrice } = wanted;
    const span = spans[k];
    if (answered.has(wanted) || !skuId || !span) return;
    added.push({ id: nextAddedId(added), skuId, qty, span, requestedPrice, by });
  });
  return { decisions, added, named };
}
