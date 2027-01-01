import type { About } from "@/lib/engine/about-lines";
import type { Reading } from "@/lib/engine/amounts";
import type { Ask } from "@/lib/engine/ask";
import { HINTED } from "@/lib/engine/asking";
import type { Item } from "@/lib/engine/book-index";
import { applyChange, inFull, namedBy, targetOf, wanted, type Change, type Taken } from "@/lib/engine/changes";
import { comesAs } from "@/lib/engine/convert";
import type { Ignored, Section } from "@/lib/engine/layout";
import { elsewhere, type Draft, type Found, type LineFinder } from "@/lib/engine/lines";
import type { Matcher } from "@/lib/engine/match";
import { spanOfRows } from "@/lib/engine/messages";
import { names, type Piece } from "@/lib/engine/pieces";
import { pointersIn, type Pointer } from "@/lib/engine/pointers";
import type { TextRow } from "@/lib/engine/rows";
import type { Range } from "@/lib/engine/segments";
import { isAboutThese, numbersOf, settleLines } from "@/lib/engine/settle-lines";
import { addsTo, doTheyWant, isThanks, POINTS_BACK, spoken, takesOurs, wishIn } from "@/lib/engine/thread";
import type { Reader } from "@/lib/engine/tokens";
import { tells } from "@/lib/engine/traits";
import type { Ours, Span } from "@/lib/types";

/**
 * Decides which messages of a thread hold the request, and puts together what
 * was said in several places. The newest message counts. When it only points at
 * an older one ("same as below but make the EMT 40"), the older one is read
 * first and the newest one changes it.
 */

/** An order that is not in the text at all: "same as last time", "the usual". */
export const EARLIER_ORDER =
  /(?<=\b(?:double|triple|twice) )(?:my|our|the) (?:last|previous) (?:order|one)\b|\bsame (?:order |thing |stuff |list |items? |parts? )?(?:as|like) (?:the |our |my )?(?:last|before|usual|always|previous)(?: (?:time|order|week|month|one))?\b|\b(?:the|my|our) usual(?: (?:order|stuff|list))?(?= ?(?:$|[.,;!]|(?:and|plus|for|but|except|with|without|minus|less|only|just|please|twice|times|x ?\d{1,2}|\d{1,2} ?x)(?: |$)))|\brepeat (?:my|our|the|that) last (?:order|one)\b|\bre-?order (?:my|our|the) last (?:order|one|list)\b|\blo mismo (?:de|que) (?:la (?:ultima|otra)(?: vez)?|siempre)\b/;

/** "Same as last time x2", "same order, twice": all of it, so many times over. */
export const TIMES_OVER = /^[ ,.;:-]{0,3}(?:(?:but|just|only|times|and) ){0,2}(?:x ?(\d{1,2})|(\d{1,2}) ?x|times (\d{1,2}|two|three|four)|(twice|doubled?|double (?:it|that|all(?: of it)?|everything|the (?:order|whole thing)))|(tripled?|triple (?:it|that|all(?: of it)?|everything)))(?= ?(?:$|[.,;!\n]|please|pls|thanks|thx))/;
const DOUBLES_IT = /\b(?:(double|twice)|(triple)) $/;

/** How many times over they want an earlier order, by the words around the ones that name it. */
export function timesOver(before: string, after: string): number | null {
  const behind = TIMES_OVER.exec(after);
  const ahead = DOUBLES_IT.exec(before);
  if (!behind) return ahead ? (ahead[1] ? 2 : 3) : null;
  const figure = behind[1] ?? behind[2] ?? behind[3];
  if (figure) return { two: 2, three: 3, four: 4 }[figure] ?? Number(figure);
  return behind[4] ? 2 : 3;
}

export interface Request {
  drafts: Draft[];
  ignored: Ignored[];
  /** The messages that were read, the newest first. */
  read: Section[];
  /** What they would take back or call off, and none of the lines answers to. */
  open: Span[];
  /** Sentences taken for a change to goods that turned out not to be on the list. */
  strangers: About[];
  /** What they say of a line by its place that is no change to it. */
  ofLines: Span[];
  /** Lines that take nothing in their place. */
  exact: Draft[];
  /** What to ask before any of it is quoted: the list may be over and done with. */
  held: string | null;
}

const words = (rows: TextRow[]) => rows.map((row) => row.text).join(" ");
const itemOf = (draft: Draft) => draft.piece.answer.match?.item;
/** Lines, and goods spoken of that would do as lines. */
const holdsLines = (found: Found[]) => found.some((one) => "draft" in one || ("mention" in one && one.asks));

/** Atoms between a line and what they say about it in the same breath. */
const RIGHT_BEHIND = 6;

/** "Actually make the QO230 x3" names it, and "1 QO330 - yes, make it 2" says a count and nothing else right behind it. */
function isPlain({ piece, cue, said }: Change, last: number): boolean {
  if (cue !== "set" || piece.reading.qty === null) return false;
  if (piece.answer.match?.comparison.hit?.how === "exact") return true;
  // "The total should be 200" may be about money.
  return !names(piece) && !/\b(?:total|sum|order|all)\b/i.test(said?.text ?? "") && Math.abs((piece.ranges[0]?.[0] ?? 0) - last) <= RIGHT_BEHIND;
}

/** Too little of a name to go by: "40 breakers". */
const VAGUE = 70;

/** Gives goods that were only mentioned the count that came later. */
function counted(mention: Draft, { reading }: Piece): Draft {
  const { qty } = reading;
  const own = mention.piece.reading;
  // "White (10-pack)" and "Qty: 2" on the next row: two of those packs.
  const inPacks = own.packed && (reading.unit === null || reading.unit === own.unit);
  const unit = inPacks ? own.unit : reading.unit;
  return {
    ...mention,
    shared: null,
    piece: { ...mention.piece, reading: { ...own, qty, unit, used: [], vague: reading.vague, inEach: inPacks ? own.inEach : reading.inEach, packed: false } },
    changed: `They ask for ${qty ?? "some"} in another sentence.`,
  };
}

/** "Quote 4 and 50 on the QO120": a count that found no goods puts the one next to it in doubt. */
function doubted(line: Draft | undefined, qty: number | null) {
  if (line && qty !== null && qty !== line.piece.reading.qty) line.piece = { ...line.piece, rival: line.piece.rival ?? qty };
}

/** "2 QO120 and 6 more", which may be more breakers or more of something else. */
function extended(line: Draft | undefined, qty: number | null) {
  if (line && qty !== null) line.changed ??= `They also wrote “${qty} more”. Is ${line.piece.reading.qty ?? "that"} the count?`;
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

/** What an answer calls by its kind, and our quote above which it stands by its number: "breakers: 5", "5 more breakers". */
function aboutOurs(found: Found[], ours: Draft[], rows: TextRow[], matcher: Matcher, reader: Reader): Found[] | null {
  const listed = found.flatMap((one) => ("draft" in one ? [one.draft] : []));
  const isVague = ({ piece }: Draft) => piece.reading.qty !== null && piece.ask.parts.length === 0 && (piece.answer.match?.confidence ?? 0) < VAGUE;
  if (ours.length === 0 || listed.length === 0 || rows.length > SHORT || !listed.every(isVague)) return null;
  const lines = listed.map(({ piece }) => namedBy(ours, piece, matcher));
  if (!lines.every((named) => named.length === 1)) return null;
  return found.map((one) => {
    if (!("draft" in one)) return one;
    const { piece } = one.draft;
    const [from] = piece.ranges[0];
    const said = rows.find((row) => from >= row.from && from < row.to)!;
    const was = lines[listed.indexOf(one.draft)][0].piece.reading.qty ?? 0;
    const qty = piece.reading.qty!;
    const isLess = /\b(?:less|fewer)\b/.test(said.text) && was > qty;
    const change: Change = {
      cue: /\b(?:more|extra|additional|another|add)\b/.test(said.text) ? "more" : "set",
      piece: isLess ? { ...piece, reading: { ...piece.reading, qty: was - qty } } : piece,
      back: false,
      all: false,
      taken: null,
      said: { start: said.start, end: said.end, text: reader.raw.slice(said.start, said.end) },
    };
    return { change };
  });
}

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
function follow(lines: Draft[], found: Found[], matcher: Matcher, over: boolean, { pointers, placed }: Pointed, open: Span[] = []): Draft | null {
  /** Goods taken back above the list they stand in. */
  const early: Change[] = [];
  /** The whole order, called off above its list. */
  let off: Taken | null = null;
  /** What the words right before struck out, for "scratch that, make it 5". */
  let struck: Draft[] = [];
  const mentions: Extract<Found, { mention: Draft }>[] = [];
  /** A count that came before any goods. */
  let first: Draft | null = null;
  /** What they talked about last, without asking for it. */
  let talk: Draft | null = null;
  const pointedAt = pointers.map(({ range }) => range);
  const take = (i: number) => mentions.splice(i, 1)[0].mention;
  for (const one of found) {
    const [before, live] = [struck, wanted(lines)];
    struck = [];
    if ("aside" in one) {
      open.push(one.aside);
      continue;
    }
    if ("stray" in one) {
      doubted(live.at(-1), one.stray);
      continue;
    }
    if ("talk" in one) {
      talk = one.talk;
      continue;
    }
    if ("mention" in one) {
      if (!priced(live, one.mention, matcher)) mentions.push(one);
      continue;
    }
    if ("count" in one) {
      const { unit } = one.count.piece.reading;
      const meant = mentions.findLastIndex(({ mention }) => !unit || unit === "EA" || itemOf(mention)?.sku.uom === unit);
      const last = live.at(-1);
      // "The QO120 in the kitchen is shot. Send me a new one."
      const isIt = one.count.piece.reading.qty === 1 && lines.length === 0 && mentions.length < 2;
      if (meant >= 0) lines.push({ ...counted(take(meant), one.count.piece), told: isIt });
      // "Last time we got 50 QO120, this time 12"
      else if (talk) lines.push({ ...counted(talk, one.count.piece), told: isIt });
      // "We need a disconnect, outdoor" and further down "Qty 2".
      // "Got any r22 left? Need a 30 lb jug": nothing they said before speaks against it.
      else if (last && !last.shared && (one.instead || last.piece.reading.prior <= HINTED || last.piece.reading.packed)) {
        Object.assign(last, counted(last, one.count.piece), (last.piece.reading.qty === null || last.piece.reading.packed) && { told: true });
      }
      else {
        // "3 of these" has its own turn.
        if (one.count.piece.reading.used.some(([at]) => has(pointedAt, at))) continue;
        // "4 QO120. Just send a roll": a roll of something, and not of breakers.
        const item = last && itemOf(last);
        if (item && !comesAs(item.sku, unit)) {
          lines.push(one.count);
          continue;
        }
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
      // "We used 7 on the last job. Send 10 more"
      lines.push({ ...counted(talk, one.change.piece), told: true });
      placed.push(...one.change.piece.ranges);
      talk = null;
      continue;
    }
    // "Yesterday I ordered 5 QO120. Make it 10 please." is about an order that is not here.
    if (talk && "change" in one && one.change.cue === "set" && one.change.back && !names(one.change.piece) && !/\b(?:this time|now)\b/i.test(one.change.said!.text)) {
      open.push(one.change.said!);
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
      const same = itemOf(draft) ? live.find((line) => itemOf(line) === itemOf(draft)) : undefined;
      // "Please take off the following: 2 QO230", which stands further up.
      if (draft.leftOff) {
        if (same) same.leftOff = draft.leftOff;
        else lines.push(draft);
        continue;
      }
      // "HOM2100 at 38.50" further up, and here "5 of the 100a 2 pole". A count that came with another line gives way.
      if (same && same.piece.reading.qty === null && qty !== null && (!same.shared || same.changed)) {
        Object.assign(same, counted(same, piece));
        placed.push(...piece.ranges);
        continue;
      }
      // "Same as below but 40 of the EMT" is not 40 more.
      if (same && over && qty !== null) applyChange([same], { cue: "set", piece, back: false, all: false, taken: null }, matcher);
      else if (same && qty === null && piece.price) priced([same], draft, matcher);
      else lines.push(sisterOf(live, draft, matcher) ?? draft);
      continue;
    }
    const { change } = one;
    const { cue, taken } = change;
    if (cue === "remove" || cue === "cancel") {
      if (applyChange(lines, change, matcher)) {
        struck = live.filter(({ leftOff }) => leftOff !== null);
        placed.push(...change.piece.ranges);
      } else if (cue === "cancel" && taken!.ahead) off = taken;
      else if (cue === "remove" && !taken!.bare) early.push(change);
      else if (!taken!.has) open.push(taken!.said);
      continue;
    }
    // They changed the count, and not their mind.
    if (cue === "set" && before.length === 1 && (change.back || !names(change.piece))) before[0].leftOff = null;
    const isTold = isPlain(change, lines.at(-1)?.piece.ranges.at(-1)?.[1] ?? 0);
    const was = isTold ? new Map(lines.map((line) => [line, line.changed])) : null;
    const applied = applyChange(before.length === 1 && !before[0].leftOff ? before : lines, change, matcher);
    if (applied) placed.push(...change.piece.ranges);
    // "2 QO120 and 6 more"
    else if (change.cue === "more" && !names(change.piece)) extended(live.at(-1), change.piece.reading.qty);
    if (applied && was) for (const line of lines) if (was.has(line) && line.changed !== was.get(line)) line.told = true;
    if (!applied && change.said && (change.unseen || (live.length === 0 && !names(change.piece) && change.piece.reading.qty !== null))) {
      open.push(change.said);
      continue;
    }
    if (!applied && change.piece.reading.qty !== null && change.piece.ask.words.length > 0 && (change.piece.answer.match || change.piece.ask.hasNoun)) {
      lines.push({ piece: change.piece, shared: null, notes: [], place: -1, changed: null, leftOff: null, riddle: null, per: null });
    }
  }
  // "Skip the QO230, Dave had some" above the list.
  for (const change of early) if (!applyChange(lines, change, matcher) && !change.denies && !change.taken!.has) open.push(change.taken!.said);
  if (off) {
    if (wanted(lines).length === 0) open.push(off.said);
    for (const line of wanted(lines)) line.leftOff = { ...off.said, how: "cancelled" };
  }
  if (first && first.place === lines[0]?.place) doubted(lines[0], first.piece.reading.qty);
  // "I need to be at 121 on the MC" may stand above the list.
  // "Bob, QO120 for the Miller job": when they name nothing else, the number they name is the order.
  const alone = lines.length === 0;
  for (const { mention, asks } of mentions) {
    if (priced(lines, mention, matcher) || !(asks || (alone && mention.piece.ask.parts.length > 0))) continue;
    // "Don't skip the QO230 like last time" is no second line of them.
    if (!lines.some((line) => itemOf(line) === itemOf(mention) && line.piece.reading.qty !== null) || itemOf(mention) === undefined) lines.push(mention);
  }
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
    const more = TIMES_OVER.exec(row.text.slice(found.index + found[0].length))?.[0].length ?? 0;
    const [from, to] = [row.start + found.index, row.start + found.index + found[0].length + more];
    const inside = reader.atoms.slice(row.from, row.to).flatMap((atom, i) => (atom.start >= from && atom.end <= to ? [row.from + i] : []));
    if (inside.length > 0) return [finder.pointer([inside[0], inside[inside.length - 1] + 1], "They mean an order from before. Ask which one.")];
  }
  return [];
}

/**
 * `own` are the messages we wrote ourselves, and `about` holds what the sentences
 * of each message say of lines that stand on the list.
 */
export function readRequest(sections: Section[], finder: LineFinder, matcher: Matcher, reader: Reader, own: Set<Section>, ours: Ours | undefined, about: ReadonlyMap<Section, About[]>): Request {
  const [top, ...older] = sections;
  if (!top) return { drafts: [], ignored: [], read: [], open: [], strangers: [], ofLines: [], exact: [], held: null };
  const tools = { finder, matcher, reader };
  const asFound = finder.find(top.request);
  const quoted = own.has(top) ? undefined : older.find((section) => own.has(section));
  const onQuote = quoted ? finder.find(quoted.request).flatMap((one) => ("draft" in one ? [one.draft] : [])) : [];
  const ofOurs = aboutOurs(asFound, onQuote, top.request, matcher, reader);
  const newest = ofOurs ?? asFound;
  const said = words(top.request);
  const lines: Draft[] = [];
  const read = [top];
  // "Line 3 needs 2 more" is dealt with as a whole.
  const settled = about.get(top)!.filter(({ loose }) => !loose);
  const isSettled = ({ range: [from] }: Pointer) => settled.some(({ start, end }) => reader.atoms[from].start >= start && reader.atoms[from].start < end);
  const pointed: Pointed = { pointers: pointersIn(top.request, reader).filter((pointer) => !isSettled(pointer)), placed: [] };

  const open: Span[] = [];
  const listed = newest.flatMap((one) => ("draft" in one ? [one.draft] : []));
  // "Never mind" and not a word more, over an older list, is about all of it.
  const cancelled = newest.some((one) => "change" in one && (one.change.cue === "cancel" || (newest.length === 1 && one.change.taken?.bare === true)));
  // "Scratch the QO230, we have plenty" is about the list below it, when that one has them.
  const isOwn = ({ cue, piece, taken }: Change) => cue === "remove" && listed.length > 0 && (taken!.which !== null || listed.some((draft) => itemOf(draft) !== undefined && itemOf(draft) === piece.answer.match?.item) || matcher.named(ownWords(piece.ask), listed.map((draft) => itemOf(draft) ?? null)).length > 0);
  // "Make the 6305s 6, and add a tube of dope": what changes was asked for further down.
  const told = newest.filter((one) => !("change" in one && isOwn(one.change)));
  const first = told.find((one) => "change" in one || "draft" in one);
  // "Line 3 is not needed" over the list it means, which is an older one.
  const places = settled.flatMap(({ things }) => things.flatMap((thing) => ("which" in thing && "nth" in thing.which ? thing.which.nth : [])));
  const numbers = numbersOf(listed, reader);
  const isAbove = ({ start }: Span) => listed.length === 0 || start < reader.atoms[listed[0].piece.ranges[0]?.[0] ?? 0].start;
  const isOfOlder =
    places.some((n) => (numbers ? !numbers.includes(n) : n > listed.length)) || settled.some((one) => isAbove(one) && !(one.ifListed ? isAboutThese(one, listed, tools) : numbers));
  // "Only need 2 belts now", over a list with 10 of them.
  const narrowing = about.get(top)!.filter(({ does, loose }) => does === "only" && loose);
  const isIn = (draft: Draft, { start, end }: Span) => draft.piece.ranges.some(([from, to]) => reader.atoms[from].start < end && reader.atoms[to - 1].end > start);
  const isNarrower = narrowing.length > 0 && listed.every((draft) => narrowing.some((one) => isIn(draft, one)));
  const changesOnly = ofOurs !== null || !holdsLines(newest) || isOfOlder || isNarrower || (first && "change" in first) || told.some((one) => "change" in one && names(one.change.piece) && one.change.cue !== "set");
  // With no goods in it, what the newest message says about the older ones counts. Our own words on top only pass them on.
  const isBare = !holdsLines(newest) && settled.length === 0 && !told.some((one) => ("change" in one && (names(one.change.piece) || one.change.piece.reading.qty !== null)) || "count" in one);
  const signature = top.signature.map((row) => reader.raw.slice(row.start, row.end)).join("\n");
  const alone = older.length === 0;
  const wish = !isBare || own.has(top) || (alone && !isThanks(said)) ? "wanted" : wishIn(spoken(top.request), signature, ours);
  let held: string | null = null;
  if (!cancelled && wish !== "done" && (changesOnly || POINTS_BACK.test(said) || addsTo(said))) {
    const theirs = older.filter((section) => !own.has(section));
    // Lines have numbers on our quotes.
    // "We can skip the sheave" and "5 more breakers", above the quote that has them.
    const isOnQuote = told.some((one) => "change" in one && one.change.cue !== "other" && one.change.cue !== "aside" && names(one.change.piece) && namedBy(onQuote, one.change.piece, matcher).length > 0);
    const isOfOurs = ofOurs !== null || isOnQuote || takesOurs(said) || addsTo(said) || places.length > 0 || isNarrower || settled.some(({ does, ifListed }) => ifListed || does === "off" || does === "only" || does === "rest");
    for (const section of isOfOurs ? [...theirs, ...older.filter((s) => own.has(s))] : theirs) {
      const found = finder.find(section.request);
      if (!holdsLines(found)) continue;
      const theirList = found.flatMap((one) => ("draft" in one ? [one.draft] : []));
      if (isNarrower && !narrowing.every((one) => isAboutThese(one, theirList, tools))) break;
      follow(lines, found, matcher, false, { pointers: [], placed: pointed.placed });
      read.push(section);
      if (wish === "unclear" && section.kind !== "forwarded") held = doTheyWant(section);
      break;
    }
  }
  const left = follow(lines, newest, matcher, read.length > 1, pointed, open);
  if (read.length === 1 && !cancelled) lines.push(...earlierOrder(top.request, finder, reader));
  if (!cancelled && wish !== "done") keepPointers(lines, pointed, finder, reader, top.request);
  if (left && lines.length === 0 && !cancelled) lines.push(left);
  // "7500 watt portable generator" and nothing else: better a line we cannot fill than none.
  if (lines.length === 0 && !cancelled && wish !== "done" && read.length === 1 && top.request.length <= SHORT) {
    finder.unused.length = 0;
    follow(lines, finder.find(top.request, true), matcher, false, { pointers: [], placed: [] });
  }

  inFull(lines);
  const strangers: About[] = [];
  const ofLines: Span[] = [];
  const exact: Draft[] = [];
  // The oldest first, as they were said.
  for (const section of [...read].reverse()) {
    const left = settleLines(lines, about.get(section) ?? [], section.request, tools);
    open.push(...left.open);
    strangers.push(...left.strangers);
    ofLines.push(...left.beside);
    exact.push(...left.exact);
  }
  const ignored = sections.flatMap((section): Ignored[] => {
    if (read.includes(section)) return section.aside;
    const rows = [...section.header, ...section.body];
    if (rows.length === 0) return [];
    return [{ ...spanOfRows(rows), reason: own.has(section) ? "Our earlier reply" : "Older message in the thread" }];
  });
  ignored.push(...finder.empty.map(({ row: { start, end }, reason }) => ({ start, end, reason })));
  return { drafts: lines, ignored: ignored.sort((a, b) => a.start - b.start), read, open, strangers, ofLines, exact, held };
}
