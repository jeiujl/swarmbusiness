import type { AddedLine } from "@/lib/added-lines";
import { unreadRowsIn } from "@/lib/attached";
import { holds, isDecided, isWhole, overlaps, readAs, type Reading } from "@/lib/decisions";
import type { Decisions } from "@/lib/order";
import type { LineDecision, Span } from "@/lib/types";

/**
 * The text of a request, put right by hand: a word that was scanned wrong, or
 * what a file says that nobody could read. The order stays the same one, and
 * what was decided on it goes along with its words, row by row.
 */

/** The rows of a text, without the ends of the lines. */
function rowsIn(text: string): Span[] {
  const rows: Span[] = [];
  let start = 0;
  for (const { index, 0: lineEnd } of text.matchAll(/\r\n|\r|\n/g)) {
    rows.push({ start, end: index });
    start = index + lineEnd.length;
  }
  return [...rows, { start, end: text.length }];
}

/** Comparing more rows than this with each other would be felt. All between the first change and the last then counts as changed. */
const MOST_COMPARED = 4_000_000;

/** For each row of the old text the row of the new one that says the same, and -1 where there is none. */
function sameRows(old: string[], now: string[]): number[] {
  const same = old.map(() => -1);
  const shorter = Math.min(old.length, now.length);
  let head = 0;
  while (head < shorter && old[head] === now[head]) same[head] = head++;
  let tail = 0;
  while (tail < shorter - head && old.at(-1 - tail) === now.at(-1 - tail)) {
    tail += 1;
    same[old.length - tail] = now.length - tail;
  }

  const [height, width] = [old.length - head - tail, now.length - head - tail];
  if (height * width === 0 || height * width > MOST_COMPARED) return same;
  // The most rows in common from each pair of rows down.
  const common = new Uint32Array((height + 1) * (width + 1));
  const at = (i: number, j: number) => i * (width + 1) + j;
  const isSame = (i: number, j: number) => old[head + i] === now[head + j];
  for (let i = height - 1; i >= 0; i--) {
    for (let j = width - 1; j >= 0; j--) {
      common[at(i, j)] = isSame(i, j) ? common[at(i + 1, j + 1)] + 1 : Math.max(common[at(i + 1, j)], common[at(i, j + 1)]);
    }
  }
  for (let i = 0, j = 0; i < height && j < width; ) {
    if (isSame(i, j)) same[head + i++] = head + j++;
    else if (common[at(i + 1, j)] >= common[at(i, j + 1)]) i += 1;
    else j += 1;
  }
  return same;
}

/** Rows that were changed where they stand: as many as before between two that were left alone. */
function inPlace(same: number[], rows: number): number[] {
  const to = [...same];
  let above = -1;
  for (let row = 0; row <= same.length; row++) {
    if (row < same.length && same[row] < 0) continue;
    const [from, below] = [above < 0 ? 0 : same[above] + 1, row < same.length ? same[row] : rows];
    if (row - above - 1 === below - from) for (let i = above + 1; i < row; i++) to[i] = from + i - above - 1;
    above = row;
  }
  return to;
}

export interface Edit {
  /** Where words of the old text stand in the new one. same is false when they were changed. Null when nothing took their place. */
  find: (words: Span) => (Span & { same: boolean }) | null;
  /** Words of the new text that somebody put in. */
  isNew: (words: Span) => boolean;
}

/** What changed from one text to the next. */
export function editOf(before: string, after: string): Edit {
  const [old, now] = [rowsIn(before), rowsIn(after)];
  const say = (text: string, rows: Span[]) => rows.map(({ start, end }) => text.slice(start, end));
  const same = sameRows(say(before, old), say(after, now));
  const to = inPlace(same, now.length);
  const kept = new Set(same);
  const rowsOf = (rows: Span[], { start, end }: Span): [number, number] => {
    const rowAt = (at: number) => rows.findLastIndex((row) => row.start <= at);
    return [rowAt(start), rowAt(Math.max(start, end - 1))];
  };

  return {
    find: (words) => {
      const [first, last] = rowsOf(old, words);
      const rows = Array.from({ length: last - first + 1 }, (_, i) => first + i);
      const isTogether = rows.every((row, i) => to[row] >= 0 && to[row] === to[first] + i);
      if (isTogether && rows.every((row) => same[row] >= 0)) {
        const shift = (at: number, row: number) => now[to[row]].start + at - old[row].start;
        return { start: shift(words.start, first), end: shift(words.end, last), same: true };
      }
      // Whatever stands between the rows above and below that are still there.
      const above = isTogether ? to[first] : (to.slice(0, first).findLast((row) => row >= 0) ?? -1) + 1;
      const below = isTogether ? to[last] : (to.slice(last + 1).find((row) => row >= 0) ?? now.length) - 1;
      const [start, end] = [now[above]?.start ?? after.length, now[below]?.end ?? 0];
      return start < end ? { start, end, same: false } : null;
    },
    isNew: (words) => {
      const [first, last] = rowsOf(now, words);
      return Array.from({ length: last - first + 1 }, (_, i) => first + i).some((row) => !kept.has(row));
    },
  };
}

/** What stands on an order beside what was read. */
export interface Standing {
  /** Decisions on lines of the old text. */
  decisions: Decisions;
  behind: LineDecision[];
  added?: AddedLine[];
  /** Something on the order still has to be looked at again. */
  asksAgain: boolean;
}

/**
 * Takes decisions and lines added by hand along to the new text. One whose words
 * now ask for something else stays behind there, so that the line asks. One whose
 * words are gone goes with them.
 */
export function carried({ decisions, behind, added, asksAgain }: Standing, before: string, after: string, now: Reading): Standing {
  const edit = editOf(before, after);
  const unread = unreadRowsIn(before);
  const taken = new Set<string>();
  const startingAt = new Map<number, Reading["lines"]>();
  for (const line of now.lines) startingAt.set(line.source.start, [...(startingAt.get(line.source.start) ?? []), line]);

  const carry = (decision: LineDecision, held: boolean): LineDecision[] => {
    const { at } = decision;
    if (!at) return [];
    // Whoever typed the new lines knows them, so only an order that was asking already goes on to ask about all of it.
    if (isWhole(at)) return asksAgain ? [{ ...decision, at: { ...at, end: after.length } }] : [];
    const to = edit.find(at);
    if (!to) return [];
    const { same, start, end } = to;
    const moved = { ...decision, at: { ...at, start, end } };
    if (same && startingAt.get(start)?.some((line) => holds(moved, line, now))) return [moved];
    if (!same) {
      // The file has been read now, which is all that was ever asked about its row.
      if (unread.some((row) => overlaps(row, at))) return [];
      const still = now.lines.find(
        ({ id, source, match, qty }) => !taken.has(id) && overlaps(source, to) && at.skuId !== null && match?.skuId === at.skuId && qty === at.qty,
      );
      if (still) {
        taken.add(still.id);
        return [{ ...decision, at: readAs(still, decision, now) }];
      }
      // A tick was for the words as they stood, and there is nothing in it to lose.
      if (!isDecided({ ...decision, approved: undefined })) return [];
    }
    return [{ ...moved, at: { ...moved.at, ...(held && { reworded: true }) } }];
  };

  const lines = (added ?? []).map((line): AddedLine => {
    const { span, wasUnread, words, ...rest } = line;
    if (!span) return line;
    const to = edit.find(span);
    if (to && (to.same || !after.slice(to.start, to.end).includes("\n"))) {
      // Nobody read the new words when it was added, so a line that is read from them now is a question.
      return { ...line, span: { start: to.start, end: to.end }, ...(!to.same && { reworded: true, wasUnread: true }) };
    }
    // They asked for it all the same. What nobody has an item for is still called what they called it.
    return { ...rest, ...(!line.skuId && { words: words ?? before.slice(span.start, span.end).replace(/\s+/g, " ").trim() }) };
  });

  const own = Object.entries(decisions);
  return {
    decisions: Object.fromEntries(own.filter(([, { at }]) => !at)),
    behind: [...own.flatMap(([, decision]) => (decision.at ? carry(decision, true) : [])), ...behind.flatMap((decision) => carry(decision, false))],
    ...(added && { added: lines }),
    asksAgain,
  };
}
