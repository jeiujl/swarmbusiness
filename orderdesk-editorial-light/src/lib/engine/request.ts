import { isOurs } from "@/lib/engine/account";
import type { Reading } from "@/lib/engine/amounts";
import type { Ask } from "@/lib/engine/ask";
import { HINTED } from "@/lib/engine/asking";
import type { Item } from "@/lib/engine/book-index";
import { applyChange, targetOf } from "@/lib/engine/changes";
import type { Ignored, Section } from "@/lib/engine/layout";
import { elsewhere, type Draft, type Found, type LineFinder } from "@/lib/engine/lines";
import type { Matcher } from "@/lib/engine/match";
import { spanOfRows } from "@/lib/engine/messages";
import { names, type Piece } from "@/lib/engine/pieces";
import { pointersIn, type Pointer } from "@/lib/engine/pointers";
import type { TextRow } from "@/lib/engine/rows";
import type { Range } from "@/lib/engine/segments";
import type { Reader } from "@/lib/engine/tokens";
import { tells } from "@/lib/engine/traits";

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
export const EARLIER_ORDER =
  /\bsame (?:order |thing |stuff |list |items? |parts? )?(?:as|like) (?:the |our |my )?(?:last|before|usual|always|previous)(?: (?:time|order|week|month|one))?\b|\b(?:the|my|our) usual(?: (?:order|stuff|list))?(?= ?(?:$|[.,;!]|(?:and|plus|for|but|except|with|without|minus|less|only|just|please) ))|\brepeat (?:my|our|the|that) last (?:order|one)\b|\bre-?order (?:my|our|the) last (?:order|one|list)\b|\blo mismo (?:de|que) (?:la (?:ultima|otra)(?: vez)?|siempre)\b/;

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

/** "2 QO120 and 6 more", which may be more breakers or more of something else. */
function extended(line: Draft | undefined, qty: number | null) {
  if (line && qty !== null) line.changed ??= `They also wrote "${qty} more". Is ${line.piece.reading.qty ?? "that"} the count?`;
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

/** The name of a picture on a row of its own, or of any file that the intake read. */
const PHOTO = /^\s*\S[^\n]{0,80}\.(?:jpe?g|png|heic|webp|gif|tiff?|pdf)\s*$|^\[attached: [^\]\n]{1,300}\]$/;

/** Rows of a message that may be about one thing only. */
const SHORT = 40;

interface Pointed {
  /** What they point at in the newest message, and what else it says. */
  pointers: Pointer[];
  /** Counts that went to a line written elsewhere. */
  placed: Range[];
}

const has = (ranges: Range[], at: number) => ranges.some(([from, to]) => at >= from && at < to);
/** Where a count stands, or what points at the thing when there is none. */
const placeOf = ({ range, reading }: Pointer) => reading.used[0]?.[0] ?? range[0];

/** Lays what a message says over the lines read so far. Answers with a count that found no goods anywhere. */
function follow(lines: Draft[], found: Found[], matcher: Matcher, over: boolean, { pointers, placed }: Pointed): Draft | null {
  const mentions: Extract<Found, { mention: Draft }>[] = [];
  /** A count that came before any goods. */
  let first: Draft | null = null;
  /** What they talked about last, without asking for it. */
  let talk: Draft | null = null;
  const pointedAt = pointers.map(({ range }) => range);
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
      else {
        // "3 of these" has its own turn.
        if (one.count.piece.reading.used.some(([at]) => has(pointedAt, at))) continue;
        if (!last) first ??= one.count;
        doubted(last, one.count.piece.reading.qty);
        continue;
      }
      talk = null;
      placed.push(...one.count.piece.ranges);
      continue;
    }
    // "We have 3 QO120 left, need 12 more"
    if (talk && "change" in one && one.change.cue === "more" && !names(one.change.piece) && one.change.piece.reading.qty !== null) {
      lines.push(counted(talk, one.change.piece));
      placed.push(...one.change.piece.ranges);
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
        placed.push(...piece.ranges);
        continue;
      }
      const same = itemOf(draft) ? lines.find((line) => itemOf(line) === itemOf(draft)) : undefined;
      // "HOM2100 at 38.50" further up, and here "5 of the 100a 2 pole". A count that came with another line gives way.
      if (same && same.piece.reading.qty === null && qty !== null && (!same.shared || same.changed)) {
        Object.assign(same, counted(same, piece));
        placed.push(...piece.ranges);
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
    if (applied) placed.push(...change.piece.ranges);
    // "2 QO120 and 6 more"
    else if (change.cue === "more" && !names(change.piece)) extended(lines.at(-1), change.piece.reading.qty);
    if (!applied && change.piece.reading.qty !== null && change.piece.ask.words.length > 0 && (change.piece.answer.match || change.piece.ask.hasNoun)) {
      lines.push({ piece: change.piece, shared: null, notes: [], place: -1, changed: null, riddle: null, per: null });
    }
  }
  if (first && first.place === lines[0]?.place) doubted(lines[0], first.piece.reading.qty);
  // "I need to be at 121 on the MC" may stand above the list.
  for (const { mention, asks } of mentions) if (!priced(lines, mention, matcher) && asks) lines.push(mention);
  return first;
}

/** A count from elsewhere becomes the quantity of a line, or a question when the line has another. */
function give(line: Draft, reading: Reading): void {
  const { piece, shared } = line;
  if (piece.reading.qty === null && !shared) Object.assign(line, counted(line, { ...piece, reading }));
  else if (piece.reading.qty !== reading.qty) line.piece = { ...piece, rival: reading.qty };
}

/**
 * Gives everything they only point at a place: a line of its own, or a question
 * on the line it speaks of. None of it may get lost.
 */
function keepPointers(lines: Draft[], { pointers, placed }: Pointed, finder: LineFinder, reader: Reader, rows: TextRow[]): void {
  const start = ({ piece }: Draft) => piece.ranges[0]?.[0] ?? -1;
  // A photo that was read stands below the message, under the name of its file.
  const photo = rows.find(({ text }) => PHOTO.test(text));
  const shown = photo ? lines.filter((line) => start(line) >= photo.to) : [];
  for (const pointer of pointers) {
    const { range, joined, reading, kind, riddle } = pointer;
    const at = placeOf(pointer);
    if (has(placed, at)) continue;
    if (photo && kind === "apart" && range[0] < photo.from && shown.length > 0) {
      // "And what is in the photo" is answered. "2 of the one in the photo" is, when it shows one thing.
      if (reading.qty === null) continue;
      if (shown.length === 1 && shown[0].piece.reading.qty === null) {
        give(shown[0], reading);
        continue;
      }
    }
    // "Need 2 of these QO120": what they want comes after.
    const around = lines.find(({ piece }) => has(piece.ranges, at));
    if (around?.piece.answer.match && !reader.tokens(start(around), range[0]).some(tells)) {
      if (reading.qty !== null) give(around, reading);
      continue;
    }
    // "2 of these:" and the part on the next row.
    const sign = reader.atoms[range[1]]?.kind === "sign" ? reader.atoms[range[1]].text : null;
    const next = lines.find((line) => start(line) === range[1] + (sign ? 1 : 0));
    if (next && reading.qty !== null && (next.piece.reading.qty === null || sign === ":")) {
      give(next, reading);
      continue;
    }
    let before: Draft | undefined;
    for (const line of lines) if (start(line) < range[0] && start(line) > (before ? start(before) : -1)) before = line;
    const own = lines.find((line) => has([range], start(line)) || has([...line.piece.reading.used, ...(line.shared?.used ?? [])], at));
    if (own === before && own && kind === "apart") {
      // "2 QO120, need 5 like the photo": the five are none of the breakers.
      Object.assign(own, finder.less(own, joined));
    } else if (own) {
      // "4 QO120. 2 of them go to Elm St": no second line.
      if (kind === "apart" || !before || own.piece.answer.match || start(own) !== range[0]) continue;
      lines.splice(lines.indexOf(own), 1);
    } else if (before && has(before.piece.ranges, at)) {
      // The 4 ft of a 4 ft tube is no count.
      if (kind === "bare") continue;
      Object.assign(before, finder.less(before, joined));
    }
    if (kind === "apart" || !before) lines.push(finder.pointer(range, riddle, reading));
    else give(before, reading);
  }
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
  const pointed: Pointed = { pointers: pointersIn(top.request, reader), placed: [] };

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
      follow(lines, found, matcher, false, { pointers: [], placed: pointed.placed });
      read.push(section);
      break;
    }
  }
  const left = follow(lines, newest, matcher, read.length > 1, pointed);
  if (read.length === 1) lines.push(...earlierOrder(top.request, finder, reader));
  if (!cancelled) keepPointers(lines, pointed, finder, reader, top.request);
  if (left && lines.length === 0 && !cancelled) lines.push(left);
  // "7500 watt portable generator" and nothing else: better a line we cannot fill than none.
  if (lines.length === 0 && !cancelled && !thanks && read.length === 1 && top.request.length <= SHORT) {
    finder.unused.length = 0;
    follow(lines, finder.find(top.request, true), matcher, false, { pointers: [], placed: [] });
  }

  const ignored = sections.flatMap((section): Ignored[] => {
    if (read.includes(section)) return section.aside;
    const rows = [...section.header, ...section.body];
    if (rows.length === 0) return [];
    return [{ ...spanOfRows(rows), reason: isOurs(section.from) ? "Our earlier reply" : "Older message in the thread" }];
  });
  ignored.push(...finder.empty.map((row) => ({ start: row.start, end: row.end, reason: "Quantity is zero" })));
  return { drafts: lines, ignored: ignored.sort((a, b) => a.start - b.start), read };
}
