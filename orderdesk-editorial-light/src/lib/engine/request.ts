import { isOurs } from "@/lib/engine/account";
import type { Ask } from "@/lib/engine/ask";
import { HINTED } from "@/lib/engine/asking";
import type { Item } from "@/lib/engine/book-index";
import { applyChange, targetOf } from "@/lib/engine/changes";
import type { Ignored, Section } from "@/lib/engine/layout";
import { elsewhere, type Draft, type Found, type LineFinder } from "@/lib/engine/lines";
import type { Matcher } from "@/lib/engine/match";
import { spanOfRows } from "@/lib/engine/messages";
import { names, type Piece } from "@/lib/engine/pieces";
import type { TextRow } from "@/lib/engine/rows";
import type { Reader } from "@/lib/engine/tokens";

/**
 * Decides which messages of a thread hold the request, and puts together what
 * was said in several places. The newest message counts. When it only points at
 * an older one ("same as below but make the EMT 40"), the older one is read
 * first and the newest one changes it.
 */

const POINTS_BACK =
  /\b(?:(?:see|per|as|from|like|list|request|order|quote|email|items?|the following|same(?: as| thing)?) (?:is |are |was )?(?:below|attached below|underneath)|below\b|same (?:as|order|thing|list|stuff|items?)\b|go ahead|proceed|let's do it|approved|looks good|(?:any|an) (?:update|word|news|luck)|still (?:need|waiting|looking)|did you (?:get|see)|following up|checking (?:in|on|back)|bumping|resend(?:ing)?|re-?quote|forward(?:ing|ed)?|see (?:the )?(?:thread|chain)|lo de abajo|lo mismo)\b/;
const JUST_THANKS =
  /^\W{0,3}(?:(?:ok(?:ay)?|perfect|great|awesome|got it|received|will do|sounds good|you're the best|thanks|thank you|thx|ty|much appreciated|gracias)\b[\s,.!]{0,4}){1,4}(?:[a-z']{1,12}[\s,.!]{0,3}){0,6}$/;
/** They take the price we gave them, so our own list is the order. */
const ACCEPTS = /\b(?:go ahead|proceed|approved|let's do it|looks good|place (?:the|this) order|ship it|send it)\b/;
/** An order that is not in the text at all: "same as last time", "the usual". */
const EARLIER_ORDER =
  /\bsame (?:order |thing |stuff |list |items? |parts? )?(?:as|like) (?:the |our |my )?(?:last|before|usual|always|previous)(?: (?:time|order|week|month|one))?\b|\b(?:the|my|our) usual(?: (?:order|stuff|list))?(?= ?(?:$|[.,;!]|and |plus |for ))|\brepeat (?:my|our|the|that) last (?:order|one)\b|\bre-?order (?:my|our|the) last (?:order|one|list)\b|\blo mismo (?:de|que) (?:la (?:ultima|otra)(?: vez)?|siempre)\b/;

export interface Request {
  drafts: Draft[];
  ignored: Ignored[];
  /** The messages that were read, the newest first. */
  read: Section[];
}

const words = (rows: TextRow[]) => rows.map((row) => row.text).join(" ");
const itemOf = (draft: Draft) => draft.piece.answer.match?.item;
/** Lines, and goods spoken of that would do as lines. */
const holdsLines = (found: Found[]) => found.some((one) => "draft" in one || ("mention" in one && one.asks));

/** Too little of a name to go by: "40 breakers". */
const VAGUE = 70;

/** Gives goods that were only mentioned the count that came later. */
function counted(mention: Draft, { reading }: Piece): Draft {
  const { qty, unit } = reading;
  return {
    ...mention,
    shared: null,
    piece: { ...mention.piece, reading: { ...mention.piece.reading, qty, unit, used: [], vague: reading.vague } },
    changed: `They ask for ${qty ?? "some"} in another sentence.`,
  };
}

/** "Quote 4 and 50 on the QO120": a count that found no goods puts the one next to it in doubt. */
function doubted(line: Draft | undefined, qty: number | null) {
  if (line && qty !== null && qty !== line.piece.reading.qty) line.piece = { ...line.piece, rival: line.piece.rival ?? qty };
}

/** Puts a price on the line it was named for. */
function priced(lines: Draft[], { piece }: Draft, matcher: Matcher): boolean {
  const line = piece.price && lines.length > 0 ? targetOf(lines, { piece, back: false }, matcher) : null;
  if (!line) return false;
  if (!line.piece.price) line.piece = { ...line.piece, price: elsewhere(piece.price!) };
  return true;
}

/** The words of an ask that are its own, without what it took from its neighbours. */
const ownWords = (ask: Ask): Ask => ({ ...ask, words: ask.words.filter(({ lent }) => !lent) });

/** Which of the goods spoken of a counted line is about: the very item, or the one its words point at. */
function mentionOf(items: (Item | null)[], { reading, answer, ask }: Piece, matcher: Matcher): number | null {
  if (reading.qty === null) return null;
  const named = answer.match ? items.indexOf(answer.match.item) : -1;
  if (named >= 0) return named;
  return (answer.match?.confidence ?? 0) < VAGUE ? matcher.pick(ownWords(ask), items) : null;
}

/** "4 reels black and 2 reels white" after a wire was named: the white one is that wire, too. */
function sisterOf(lines: Draft[], { piece }: Draft, matcher: Matcher): Draft | null {
  const { reading, ask, answer } = piece;
  const own = ownWords(ask);
  const { unit } = reading;
  if (!unit || (answer.match?.confidence ?? 0) >= VAGUE || own.words.some(({ role }) => role === "noun" || role === "part")) return null;
  const line = lines.findLast((one) => itemOf(one)?.sku.uom === unit);
  const version = line && matcher.version(own, itemOf(line)!);
  return version ? { ...line, shared: null, piece: { ...piece, answer: version, price: piece.price ?? line.piece.price }, changed: null } : null;
}

/** Lays what a message says over the lines read so far. Answers with counts of things nobody named. */
function follow(lines: Draft[], found: Found[], matcher: Matcher, over: boolean): Draft[] {
  const mentions: Extract<Found, { mention: Draft }>[] = [];
  const pointers: Draft[] = [];
  /** A count that came before any goods. */
  let first: Draft | null = null;
  /** What they talked about last, without asking for it. */
  let talk: Draft | null = null;
  const take = (i: number) => mentions.splice(i, 1)[0].mention;
  for (const one of found) {
    if ("stray" in one) {
      doubted(lines.at(-1), one.stray);
      continue;
    }
    if ("talk" in one) {
      talk = one.talk;
      continue;
    }
    if ("mention" in one) {
      if (!priced(lines, one.mention, matcher)) mentions.push(one);
      continue;
    }
    if ("count" in one) {
      const { unit } = one.count.piece.reading;
      const meant = mentions.findLastIndex(({ mention }) => !unit || unit === "EA" || itemOf(mention)?.sku.uom === unit);
      const last = lines.at(-1);
      if (meant >= 0) lines.push(counted(take(meant), one.count.piece));
      // "Last time we got 50 QO120, this time 12"
      else if (talk) lines.push(counted(talk, one.count.piece));
      // "We need a disconnect, outdoor" and further down "Qty 2".
      else if (last && !last.shared && last.piece.reading.prior <= HINTED) Object.assign(last, counted(last, one.count.piece));
      // "Can you do 2 of these (photo)" is a line, whatever else they name.
      else if (one.apart) lines.push(one.count);
      else {
        pointers.push(one.count);
        if (!last) first ??= one.count;
        doubted(last, one.count.piece.reading.qty);
      }
      talk = null;
      continue;
    }
    // "We have 3 QO120 left, need 12 more"
    if (talk && "change" in one && one.change.cue === "more" && !names(one.change.piece) && one.change.piece.reading.qty !== null) {
      lines.push(counted(talk, one.change.piece));
      talk = null;
      continue;
    }
    talk = null;
    if ("draft" in one) {
      const { draft } = one;
      const { piece } = draft;
      const { qty } = piece.reading;
      const meant = mentionOf(mentions.map(({ mention }) => itemOf(mention) ?? null), piece, matcher);
      if (meant !== null) {
        lines.push(counted(take(meant), piece));
        continue;
      }
      const open = lines.at(-1);
      // "I need 2 of these:" and the thing below it.
      if (open?.riddle && !open.piece.answer.match && qty === null && !draft.shared) {
        lines[lines.length - 1] = counted(draft, open.piece);
        continue;
      }
      const same = itemOf(draft) ? lines.find((line) => itemOf(line) === itemOf(draft)) : undefined;
      // "HOM2100 at 38.50" further up, and here "5 of the 100a 2 pole". A count that came with another line gives way.
      if (same && same.piece.reading.qty === null && qty !== null && (!same.shared || same.changed)) {
        Object.assign(same, counted(same, piece));
        continue;
      }
      // "Same as below but 40 of the EMT" is not 40 more.
      if (same && over && qty !== null) applyChange([same], { cue: "set", piece, back: false, all: false }, matcher);
      else if (same && qty === null && piece.price) priced([same], draft, matcher);
      else lines.push(sisterOf(lines, draft, matcher) ?? draft);
      continue;
    }
    const { change } = one;
    const applied = applyChange(lines, change, matcher);
    // "2 QO120 and 6 more"
    if (!applied && change.cue === "more" && !names(change.piece)) doubted(lines.at(-1), change.piece.reading.qty);
    if (!applied && change.piece.reading.qty !== null && change.piece.ask.words.length > 0 && (change.piece.answer.match || change.piece.ask.hasNoun)) {
      lines.push({ piece: change.piece, shared: null, notes: [], place: -1, changed: null, riddle: null, per: null });
    }
  }
  if (first && first.place === lines[0]?.place) doubted(lines[0], first.piece.reading.qty);
  // "I need to be at 121 on the MC" may stand above the list.
  for (const { mention, asks } of mentions) if (!priced(lines, mention, matcher) && asks) lines.push(mention);
  return pointers;
}

/** "Same as last time" with no last time to look at. */
function earlierOrder(rows: TextRow[], finder: LineFinder, reader: Reader): Draft[] {
  for (const row of rows) {
    const found = EARLIER_ORDER.exec(row.text);
    if (!found) continue;
    const [from, to] = [row.start + found.index, row.start + found.index + found[0].length];
    const inside = reader.atoms.slice(row.from, row.to).flatMap((atom, i) => (atom.start >= from && atom.end <= to ? [row.from + i] : []));
    if (inside.length > 0) return [finder.pointer([inside[0], inside[inside.length - 1] + 1], "They mean an order from before. Ask which one.")];
  }
  return [];
}

export function readRequest(sections: Section[], finder: LineFinder, matcher: Matcher, reader: Reader): Request {
  const [top, ...older] = sections;
  if (!top) return { drafts: [], ignored: [], read: [] };
  const newest = finder.find(top.request);
  const said = words(top.request);
  const lines: Draft[] = [];
  const read = [top];

  const cancelled = newest.some((one) => "change" in one && one.change.cue === "cancel");
  // "Make the 6305s 6, and add a tube of dope": what changes was asked for further down.
  const first = newest.find((one) => "change" in one || "draft" in one);
  const changesOnly = !holdsLines(newest) || (first && "change" in first) || newest.some((one) => "change" in one && names(one.change.piece) && one.change.cue !== "set");
  const thanks = JUST_THANKS.test(said) && !POINTS_BACK.test(said);
  if (!cancelled && !thanks && (changesOnly || POINTS_BACK.test(said))) {
    const accepts = ACCEPTS.test(said);
    const theirs = older.filter((section) => !isOurs(section.from));
    for (const section of accepts ? [...theirs, ...older.filter((s) => isOurs(s.from))] : theirs) {
      const found = finder.find(section.request);
      if (!holdsLines(found)) continue;
      follow(lines, found, matcher, false);
      read.push(section);
      break;
    }
  }
  const pointers = follow(lines, newest, matcher, read.length > 1);
  if (read.length === 1) lines.push(...earlierOrder(top.request, finder, reader));
  if (lines.length === 0 && !cancelled) lines.push(...pointers.slice(0, 1));

  const ignored = sections.flatMap((section): Ignored[] => {
    if (read.includes(section)) return section.aside;
    const rows = [...section.header, ...section.body];
    if (rows.length === 0) return [];
    return [{ ...spanOfRows(rows), reason: isOurs(section.from) ? "Our earlier reply" : "Older message in the thread" }];
  });
  ignored.push(...finder.empty.map((row) => ({ start: row.start, end: row.end, reason: "Quantity is zero" })));
  return { drafts: lines, ignored: ignored.sort((a, b) => a.start - b.start), read };
}
