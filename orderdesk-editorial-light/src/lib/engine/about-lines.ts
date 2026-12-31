import * as say from "@/lib/engine/about-words";
import type { Which } from "@/lib/engine/taking-back";
import type { Span } from "@/lib/types";

/**
 * Reads what a sentence says about lines that stand on the list already, and
 * that it names by their place or in front of the verb: "take items 2 and 4
 * off", "the QO230 is not needed", "line 2 should be 10". It goes by whole
 * clauses only. With one word too many a person has to read it.
 */

/** A line by its place on the list, with its name once more in "line 2 (QO230)", or words for goods. */
export type Thing = { which: Which; called: Span | null } | { goods: Span };

export interface About extends Span {
  /**
   * off: they do not want it any more. only: it is all they want. rest: they do
   * not want the others. set, more, double, halve: another count. swap: another
   * item. price: what they want to pay. exact: nothing in its place. keep:
   * "don't skip line 3". unclear: what they want of it is for a person to read.
   */
  does: "off" | "only" | "rest" | "set" | "more" | "double" | "halve" | "swap" | "price" | "exact" | "keep" | "unclear";
  things: Thing[];
  /** Where it stands what they want instead: the 10 of "line 2 should be 10", the QO240 of "make line 2 a QO240". */
  wants: Span | null;
  /** How many of them, in "two of the 230s are not needed". */
  some: Span | null;
  /** "QO230 - not needed" may be a row of the list itself. It is about another line only when there is one. */
  loose: boolean;
  /** The words that go with it: the clause it stands in, or the sentence when that names goods as well. */
  around: Span;
}

/** How some words speak of goods: by a name, or by a number that may be one. */
export type GoodsIn = (span: Span) => "named" | "number" | null;

/** Nobody names more lines than this one after the other. */
const MOST = 60;
/** Nobody needs more words than this to say which goods they mean. */
const LONGEST_NAME = 8;
/** Longer than this it is no sentence, and nobody would find a line in it. */
const LONGEST = 600;

/** A place in a clause that moves on as its words are understood. */
class Place {
  constructor(
    readonly text: string,
    public at: number,
  ) {}

  eat(pattern: RegExp): RegExpExecArray | null {
    pattern.lastIndex = this.at;
    const found = pattern.exec(this.text);
    if (found) this.at = pattern.lastIndex;
    return found;
  }

  sees(pattern: RegExp): boolean {
    pattern.lastIndex = this.at;
    return pattern.test(this.text);
  }

  /** Reads something, and goes back to where it was when there is no such thing. */
  attempt<Found>(read: () => Found | null | false | undefined): Found | null {
    const from = this.at;
    const found = read();
    if (found) return found;
    this.at = from;
    return null;
  }
}

/** How far a list of lines goes. */
interface Reach {
  /** Whether "lines 2 to 4" may be a run of them, and not "line 2, to 4". */
  to: boolean;
  /** Where something new begins: the comma of "go ahead with lines 1 and 3, and line 3 should be 10". */
  until: number;
}

/** "Line 3", "items 2, 4 and 6-8". */
function placesAt(place: Place, { to, until }: Reach): Which | null {
  return place.attempt(() => {
    const first = place.eat(say.FIRST_PLACE);
    if (!first) return null;
    const nth = [Number(first[2])];
    const several = say.SEVERAL.test(first[1] ?? "");
    const upTo = () =>
      place.attempt(() => {
        const run = place.eat(say.UP_TO) ?? (several ? place.eat(say.UP_TO_APART) : null);
        const last = run ?? (to && several && nth.length === 1 ? place.eat(say.UP_TO_ALSO) : null);
        const [low, high] = [nth[nth.length - 1], Number(last?.[1])];
        if (!last || high <= low + (run ? 0 : 1) || high - low >= MOST) return false;
        for (let n = low + 1; n <= high; n++) nth.push(n);
        return true;
      });
    upTo();
    const another = () => (place.at < until ? place.eat(say.NEXT_PLACE) : null);
    for (let next = another(); next && nth.length < MOST; next = another()) {
      nth.push(Number(next[1] ?? next[2]));
      upTo();
    }
    return !nth.includes(0) && { nth };
  });
}

/** "The first one", "the last two". */
function orderAt(place: Place): Which | null {
  const found = place.eat(say.BY_ORDER);
  if (!found) return null;
  const [, last, first, nth, many] = found;
  if (last) return { last: say.manyIn(many) };
  return first ? { first: say.manyIn(many) } : { nth: [say.nthOf(nth)] };
}

/** Whether the words between two places of a clause speak of goods. */
type IsGoods = (from: number, to: number) => boolean;

/** "The QO230", "the homeline breakers", "30 amp 2 pole breakers". */
function goodsAt(place: Place, isGoods: IsGoods): { span: Span; bare: boolean } | null {
  return place.attempt(() => {
    const from = place.at;
    const bare = !place.eat(say.ARTICLE);
    const start = place.at;
    let end = start;
    for (let n = 0; n < LONGEST_NAME; n++) {
      const back = place.at;
      const word = place.eat(say.WORD);
      // "Conduit 3/4 in" may have an "in" that is none.
      const isInch = word?.[1] === "in" && /\d$/.test(place.text.slice(0, back));
      if (!word || (n > 0 && word[0][0] !== " ") || (say.isNoName(word[1]) && !isInch)) {
        place.at = back;
        break;
      }
      if (say.isNoGoods(word[1])) return null;
      end = place.at;
    }
    // "Lines 2 and 3, 10 each": a number alone is a count.
    const isCount = bare && /^[\d,.]+$/.test(place.text.slice(start, end));
    return end > start && !isCount && isGoods(start, end) && { span: { start: from, end }, bare };
  });
}

interface Named {
  things: Thing[];
  /** All of them are called by their place. */
  byPlace: boolean;
  /** One of them has its name beside its place, or no "the" in front of it: a row of a list looks like that. */
  bare: boolean;
}

/** Everything they name one after the other. `called` lets a name stand behind a place. */
function namedAt(place: Place, isGoods: IsGoods, { called, ...reach }: Reach & { called: boolean }): Named | null {
  const named: Named = { things: [], byPlace: true, bare: false };
  while (named.things.length < MOST) {
    const found = place.attempt((): Thing | null => {
      if (named.things.length > 0 && (place.at >= reach.until || !place.eat(say.NEXT_GOODS))) return null;
      const from = place.at;
      const which = placesAt(place, reach) ?? orderAt(place);
      if (which) {
        // "The #2 thhn" is a wire, and no line.
        const behind = place.at;
        const gauge = place.sees(say.WIRE_BEHIND) && /^(?:the )?(?:#|no)/.test(place.text.slice(from)) && place.attempt(() => {
          place.at = from;
          const goods = goodsAt(place, isGoods);
          return goods && goods.span.end > behind && goods;
        });
        if (gauge) {
          named.bare ||= gauge.bare;
          return { goods: gauge.span };
        }
        const name = called && place.attempt(() => {
          const opened = place.eat(say.ALSO_CALLED);
          const goods = opened && goodsAt(place, isGoods);
          if (goods && /[(,]/.test(opened[0])) place.eat(say.CLOSES);
          // "Cancel line 2, 4 QO260" goes on to something else.
          return goods && !/^\d+ /.test(place.text.slice(goods.span.start)) && goods;
        });
        named.bare ||= Boolean(name);
        return { which, called: name ? name.span : null };
      }
      const goods = goodsAt(place, isGoods);
      if (goods) named.bare ||= goods.bare;
      return goods && { goods: goods.span };
    });
    if (!found) break;
    named.byPlace &&= "which" in found;
    named.things.push(found);
  }
  return named.things.length > 0 ? named : null;
}

type Read = Omit<About, "start" | "end" | "around"> & { from: number; to: number };

/** Nobody names more lines than this with a "line" for each. */
const MOST_SEAMS = 6;
/** Where something new may begin with a "line 3", the likeliest place first. */
function seamsIn(text: string, from: number): { at: number; next: number }[] {
  const all = [...text.slice(from).matchAll(say.SEAM)].slice(0, MOST_SEAMS).map((found) => ({ at: from + found.index, next: from + found.index + found[0].length, comma: found[1] !== undefined })).reverse();
  return [...all.filter(({ comma }) => comma), ...all.filter(({ comma }) => !comma)];
}

/**
 * What a clause says from a position on, or null when it is about something else
 * or holds a word we cannot place. `before` is what the clause in front of it said.
 */
function clauseAt(text: string, start: number, isGoods: IsGoods, before: Read | null): Read | null {
  const place = new Place(text, start);
  let from = start;
  let isAlso = false;
  if (start === 0 && !place.sees(say.FIRST_PLACE) && place.eat(say.CALLED)) from = place.at;
  for (let n = 0; n < 6; n++) {
    const lead = place.eat(say.LEADS_IN);
    if (!lead && !place.eat(say.HEARD)) break;
    if (lead) isAlso ||= say.IN_ADDITION.test(lead[0]);
    // "Morning, skip line 3" starts behind the comma. "Dave says we don't need it" starts with Dave.
    if (lead && /[,.:;!)-] ?$/.test(lead[0])) from = place.at;
  }
  const verb = place.at;
  let perhaps = false;
  for (let n = 0; n < 5; n++) {
    if (place.eat(say.PERHAPS)) perhaps = true;
    else if (!place.eat(say.POLITELY)) break;
  }
  const isRequest = place.at > verb;
  /** Whether what comes behind a position asks about this. "Can you do $14.50 on line 3?" asks something of its own. */
  const isAskedFrom = (behind: number) => !isRequest && /\?\W*$/.test(text) && !say.ASKS_ANEW.test(text.slice(behind));
  const first = place.at;

  /** Whether the name of a line may stand beside its place. */
  let called = true;
  let until = Infinity;
  const named = (to = true) => namedAt(place, isGoods, { to, until, called });
  const places = (to = true) => {
    const found = named(to);
    return found?.byPlace ? found : null;
  };
  /** The clause, when it ends behind what was understood. */
  const close = (does: About["does"], what: Named | null, more: Partial<Pick<Read, "wants" | "some" | "loose">> = {}): Read | null => {
    if (!what) return null;
    const behind = place.at;
    for (let n = 0; n < 6 && place.eat(say.TAIL); n++);
    const hangs = place.sees(say.HANGS);
    if (!hangs && !place.sees(say.OVER)) return null;
    const isOpen = perhaps || hangs || isAskedFrom(place.at);
    // Of goods called by name, the reading of the list tells what comes of an if.
    if (isOpen && !what.byPlace) return null;
    const adds = (does === "only" || does === "rest") && (isAlso || say.IN_ADDITION.test(text.slice(behind, place.at)));
    return { does: isOpen ? "unclear" : adds ? "keep" : does, things: what.things, wants: null, some: null, loose: false, ...more, from, to: place.at };
  };
  const figure = (): Span | null => {
    const found = place.eat(say.FIGURE_HERE);
    return found && { start: found.index, end: found.index + found[0].length };
  };
  const counted = (what: Named | null): Read | null => {
    const count = what && figure();
    if (!count) return null;
    if (say.NOTHING.test(text.slice(count.start))) return close("off", what);
    // "Lines 2 and 3 should be 10 and 20."
    const isShared = what.things.length === 1 && "which" in what.things[0] && !("nth" in what.things[0].which && what.things[0].which.nth.length > 1);
    return isShared || !place.sees(say.NEXT_FIGURE) ? close("set", what, { wants: count }) : null;
  };
  const instead = (what: Named | null): Read | null => {
    const goods = what && goodsAt(place, isGoods);
    if (!goods) return null;
    place.attempt(() => place.eat(say.NOT_THE) && goodsAt(place, isGoods));
    return close("swap", what, { wants: goods.span });
  };
  const money = (what: Named | null): Read | null => {
    const found = what && place.eat(say.MONEY);
    return found ? close("price", what, { wants: { start: found.index, end: found.index + found[0].length } }) : null;
  };

  const others: Named = { things: [], byPlace: true, bare: false };
  const part = (some: RegExpExecArray | null, what: Named | null) => (some && what?.things.length === 1 ? { start: some.index, end: some.index + some[1].length } : null);
  /** "Two of the 230s", behind a verb that takes them off. */
  const offOf = (isOff: (what: Named) => unknown): Read | null => {
    const some = place.eat(say.SOME_OF);
    const what = named();
    return what && isOff(what) ? close("off", what, { some: part(some, what) }) : null;
  };

  const verbFirst: (() => Read | null | false | undefined)[] = [
    () => place.eat(say.DONT_NEED) && (place.eat(say.THE_REST) ? close("rest", others) : offOf(() => true)),
    // One thing behind the verb is read with the list, which knows what it is about.
    () => place.eat(say.TAKE_OFF) && (place.eat(say.THE_REST) ? close("rest", others) : offOf(({ things, byPlace }) => things.length > 1 || byPlace)),
    () => place.eat(say.NONE_OF) && close("off", named()),
    () => {
      const before = text.slice(0, place.at);
      const what = place.eat(say.ALL_BUT) && named();
      // "Go ahead except for the 230s" is read here. Most of what is said of one thing is read with the list, which knows "2 QO120 without the plug on".
      const isRead = what !== null && (what.things.length > 1 || what.byPlace || say.AGREED.test(before));
      return isRead && close(say.HAVE_THE_REST.test(before) ? "only" : "off", what);
    },
    () => place.eat(say.NO_SUBS_ON) && close("exact", places()),
    () => {
      if (!place.eat(say.NOT_TO) || !(place.eat(say.TAKE_OFF) ?? place.eat(say.AROUND) ?? place.eat(say.SET))) return null;
      const what = places();
      place.eat(say.OFF);
      return close("keep", what);
    },
    () => place.eat(say.AROUND) && offOf(() => place.eat(say.OFF)),
    () => {
      const what = place.eat(say.ONLY) && named();
      place.eat(say.NO_MORE);
      return what && close("only", what, { loose: !what.byPlace });
    },
    () => {
      const what = place.eat(say.KEEP) && named();
      if (!what) return null;
      place.eat(say.STAYS);
      return place.eat(say.NO_MORE) ? close("only", what) : close("keep", what.byPlace ? what : null);
    },
    () => {
      const what = place.eat(say.GOES_AHEAD) && named();
      return what && (place.eat(say.NO_MORE) ?? what.byPlace) && close("only", what, { loose: !what.byPlace });
    },
    () => place.eat(say.DOUBLE) && close("double", places()),
    () => {
      const cut = place.eat(say.HALVE);
      const what = cut && places();
      return what && (!cut[0].startsWith("cut") || place.eat(say.IN_HALF)) && close("halve", what);
    },
    () => {
      const what = place.eat(say.SET) && places(false);
      return what && place.eat(say.SET_TO) && counted(what);
    },
    () => {
      const what = place.eat(say.SET_PRICE) && places(false);
      return what && (place.eat(say.AT_PRICE) ?? place.eat(say.SPACE)) && money(what);
    },
    () => {
      place.eat(say.PRICED);
      const found = place.eat(say.MONEY);
      return found && place.eat(say.ON) && close("price", places(), { wants: { start: found.index, end: found.index + found[0].length } });
    },
    () => {
      const what = place.eat(say.SWAP) && places(false);
      place.attempt(() => place.eat(say.FROM) && goodsAt(place, isGoods));
      return what && place.eat(say.INTO) && instead(what);
    },
    () => {
      if (!place.eat(say.SO_MANY)) return null;
      const from = place.at;
      const wants = place.eat(say.FIGURE_ALONE) && { start: from, end: place.at };
      const what = place.eat(say.OF_LINE) && places(false);
      return what && close(say.ON_TOP.test(text.slice(first, place.at)) ? "more" : "set", what, { wants });
    },
  ];

  /** "Line 2 is not needed", "the QO230 can come off", "lines 1 and 3 approved". */
  const thingFirst = (): Read | null => {
    const some = place.eat(say.SOME_OF);
    const what = named();
    if (!what) return null;
    const isTwice = what.things.some((thing) => "which" in thing && thing.called);
    const isRow = isTwice || (what.bare && /^\d/.test(text.slice(from)));
    const off =
      place.attempt(() => place.eat(say.GONE) && close("off", what, { some: part(some, what), loose: isRow })) ??
      place.attempt(() => place.eat(say.MARKED) && close("off", what, { some: part(some, what), loose: isTwice || !what.byPlace }));
    if (off || some) return off;
    if (!what.byPlace) {
      // "The QO230 is off" may be a breaker that tripped.
      const read = place.eat(say.IS_OFF) && close("off", what, { loose: true });
      return read && { ...read, does: "unclear" };
    }
    return (
      place.attempt(() => place.eat(say.APPROVED) && close("only", what)) ??
      place.attempt(() => place.eat(say.STAYS) && close("keep", what)) ??
      place.attempt(() => place.eat(say.EXACTLY) && close("exact", what)) ??
      place.attempt(() => place.eat(say.DOUBLED) && close("double", what)) ??
      // "The QO230 can come off, and line 4 as well."
      place.attempt(() => (place.eat(say.AS_WELL) ?? isAlso) && close(before?.does ?? "keep", what, { wants: before?.wants ?? null }))
    );
  };
  /** "Line 2 should be 10", "line 3: add 2", "line 2 at $38.50", "line 2 should be QO240". */
  const figureBehind = (): Read | null => {
    const what = places(false);
    return (
      what &&
      (place.attempt(() => {
        const from = place.eat(say.PLUS) && place.at;
        const wants = from !== null && place.eat(say.FIGURE_ALONE) && { start: from, end: place.at };
        return wants && place.eat(say.MORE_BEHIND) && close("more", what, { wants });
      }) ??
        place.attempt(() => place.eat(say.AT_PRICE) && money(what)) ??
        place.attempt(() => place.eat(say.IS_NOW) && counted(what)) ??
        place.attempt(() => place.eat(say.SHOULD_BE) && instead(what)))
    );
  };
  const theRest = () => place.eat(say.THE_REST) && (place.eat(say.GONE) ?? place.eat(say.MARKED)) && close("rest", others);
  const whole = () => {
    for (const read of [...verbFirst, theRest, thingFirst, figureBehind]) {
      const found = place.attempt(read);
      if (found) return found;
    }
    return null;
  };
  for (called of [true, false]) {
    const found = whole();
    if (found) return found;
  }
  // With what comes behind the last "line" it makes no sense. It may do so in two parts, when both do.
  called = true;
  for (const { at, next } of seamsIn(text, first)) {
    until = at;
    const found = whole();
    if (found && found.to <= next) return new Place(text, next).sees(say.LACKS_ONE) || !clauseAt(text, next, isGoods, found) ? null : found;
  }
  return null;
}

/** The text of a sentence with single spaces, and where each of its characters stands. */
function flattened(text: string, { start, end }: Span): { flat: string; at: number[] } {
  let flat = "";
  const at: number[] = [];
  for (let i = start; i < end; i++) {
    const isSpace = /\s/.test(text[i]);
    if (isSpace && (flat === "" || flat.endsWith(" "))) continue;
    flat += isSpace ? " " : text[i];
    at.push(i);
  }
  at.push(end);
  return { flat, at };
}

/** What some sentences say about lines of the list. */
export function aboutLines(text: string, sentences: Span[], goodsIn: GoodsIn): About[] {
  const found: About[] = [];
  const all = sentences.map((sentence) => flattened(text, sentence.end - sentence.start > LONGEST ? { start: sentence.start, end: sentence.start } : sentence));
  const spanOf = (at: number[], from: number, to: number): Span => ({ start: at[from], end: at[to - 1] + 1 });
  // "Line 1: 4 QO120" over "Line 2: 2 QO230" is the list itself.
  const opens = all.map(({ flat, at }) => {
    const label = say.OPENS_WITH_PLACE.exec(flat);
    if (!label) return null;
    const behind = flat.slice(label[0].length);
    const hasGoods = behind !== "" && goodsIn(spanOf(at, label[0].length, flat.length)) === "named";
    return { hasGoods, isRow: hasGoods && !say.isNoName(/^[a-z']*/.exec(behind)![0]) && !say.NO_ROW.test(behind) };
  });
  const isNumbered = opens.filter((open, i) => open?.isRow || (open && !opens[i + 1] && all[i + 1] && goodsIn(spanOf(all[i + 1].at, 0, all[i + 1].flat.length)) === "named")).length > 1;

  all.forEach(({ flat, at }, i) => {
    if (!say.HINT.test(flat)) return;
    const isRow = opens[i] !== null && (isNumbered || opens[i]!.isRow);
    const isName = (from: number, to: number) => goodsIn(spanOf(at, from, to)) !== null;
    const own: (Read & { isAlone?: boolean })[] = [];
    const breaks = [...flat.matchAll(say.CLAUSE)].map(({ index, 0: mark }) => ({ at: index, next: index + mark.length }));
    const starts = [...new Set([0, ...breaks.map(({ next }) => next), ...[...flat.matchAll(say.BUT_FOR)].map(({ index }) => index)])].sort((a, b) => a - b);
    let passed = 0;
    for (const start of starts) {
      if (start < passed) continue;
      const read = clauseAt(flat, start, isName, own.at(-1) ?? null);
      // A row of the list says something of another line only when there is one like it.
      const holdsGoods = read !== null && read.things.some((thing) => "goods" in thing || thing.called !== null);
      if (!read || (start === 0 && isRow && !holdsGoods && read.does !== "off")) continue;
      own.push(start === 0 && isRow && holdsGoods ? { ...read, loose: true } : read);
      passed = read.to;
    }
    // Whatever else is said about a line of the list is for a person.
    for (const { index, 0: said } of [...flat.matchAll(say.BY_PLACE), ...(say.OF_AN_ORDER.test(flat) ? flat.matchAll(say.BY_TURN) : [])]) {
      if ((index === 0 && isRow) || own.some(({ from, to }) => index < to && index + said.length > from)) continue;
      const place = new Place(flat, index);
      const which = placesAt(place, { to: true, until: Infinity }) ?? orderAt(place);
      if (!which) continue;
      // "Split line 2 in two boxes": with no goods of its own, nothing of the clause may be taken for any.
      const from = breaks.findLast(({ next }) => next <= index)?.next ?? 0;
      const to = breaks.find((one) => one.at >= place.at)?.at ?? flat.length;
      const isAlone = to - from > place.at - index && (from === index || goodsIn(spanOf(at, from, index)) !== "named") && (to === place.at || goodsIn(spanOf(at, place.at, to)) !== "named") && !own.some((one) => one.from < to && one.to > from);
      own.push({ does: "unclear", things: [{ which, called: null }], wants: null, some: null, loose: false, isAlone, from: isAlone ? from : index, to: isAlone ? to : place.at });
    }
    const inText = (span: Span | null) => span && spanOf(at, span.start, span.end);
    for (const { from, to, things, wants, some, isAlone = true, ...read } of own) {
      found.push({
        ...read,
        ...spanOf(at, from, to),
        things: things.map((thing) => ("goods" in thing ? { goods: inText(thing.goods)! } : { ...thing, called: inText(thing.called) })),
        wants: inText(wants),
        some: inText(some),
        around: isAlone ? spanOf(at, from, to) : spanOf(at, 0, flat.length),
      });
    }
  });
  return found.sort((a, b) => a.start - b.start);
}
