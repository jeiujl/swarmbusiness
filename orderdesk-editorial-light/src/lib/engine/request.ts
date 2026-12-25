import { isOurs } from "@/lib/engine/account";
import { applyChange } from "@/lib/engine/changes";
import type { Ignored, Section } from "@/lib/engine/layout";
import type { Draft, Found, LineFinder } from "@/lib/engine/lines";
import type { Matcher } from "@/lib/engine/match";
import { spanOfRows } from "@/lib/engine/messages";
import type { TextRow } from "@/lib/engine/rows";

/**
 * Decides which messages of a thread hold the request. The newest one counts.
 * When it only points at an older one ("same as below but make the EMT 40"),
 * the older one is read first and the newest one changes it.
 */

const POINTS_BACK =
  /\b(?:(?:see|per|as|from|like|list|request|order|quote|email|items?|the following|same(?: as| thing)?) (?:is |are |was )?(?:below|attached below|underneath)|below\b|same (?:as|order|thing|list|stuff|items?)\b|go ahead|proceed|let's do it|approved|looks good|(?:any|an) (?:update|word|news|luck)|still (?:need|waiting|looking)|did you (?:get|see)|following up|checking (?:in|on|back)|bumping|resend(?:ing)?|re-?quote|forward(?:ing|ed)?|see (?:the )?(?:thread|chain)|lo de abajo|lo mismo)\b/;
const JUST_THANKS =
  /^\W{0,3}(?:(?:ok(?:ay)?|perfect|great|awesome|got it|received|will do|sounds good|you're the best|thanks|thank you|thx|ty|much appreciated|gracias)\b[\s,.!]{0,4}){1,4}(?:[a-z']{1,12}[\s,.!]{0,3}){0,6}$/;
/** They take the price we gave them, so our own list is the order. */
const ACCEPTS = /\b(?:go ahead|proceed|approved|let's do it|looks good|place (?:the|this) order|ship it|send it)\b/;

export interface Request {
  drafts: Draft[];
  ignored: Ignored[];
  /** The messages that were read, the newest first. */
  read: Section[];
}

const words = (rows: TextRow[]) => rows.map((row) => row.text).join(" ");
const drafts = (found: Found[]) => found.flatMap((one) => ("draft" in one ? [one.draft] : []));
const itemOf = (draft: Draft) => draft.piece.answer.match?.item;

/** Lays what a message says over the lines read so far. */
function follow(lines: Draft[], found: Found[], matcher: Matcher, over: boolean) {
  for (const one of found) {
    if ("draft" in one) {
      // "Same as below but 40 of the EMT" is not 40 more.
      const same = over && itemOf(one.draft) ? lines.find((line) => itemOf(line) === itemOf(one.draft)) : undefined;
      const { qty } = one.draft.piece.reading;
      if (same && qty !== null) {
        const change = { cue: "set" as const, piece: one.draft.piece, back: false };
        applyChange([same], change, matcher);
      } else lines.push(one.draft);
      continue;
    }
    const { change } = one;
    const applied = applyChange(lines, change, matcher);
    if (!applied && change.piece.reading.qty !== null && change.piece.ask.words.length > 0 && (change.piece.answer.match || change.piece.ask.hasNoun)) {
      lines.push({ piece: change.piece, shared: null, notes: [], place: -1, changed: null });
    }
  }
}

export function readRequest(sections: Section[], finder: LineFinder, matcher: Matcher): Request {
  const [top, ...older] = sections;
  if (!top) return { drafts: [], ignored: [], read: [] };
  const newest = finder.find(top.request);
  const said = words(top.request);
  const lines: Draft[] = [];
  const read = [top];

  const cancelled = newest.some((one) => "change" in one && one.change.cue === "cancel");
  const own = drafts(newest).length;
  const changesOnly = own === 0 || newest.some((one) => "change" in one && one.change.piece.ask.words.length > 0 && one.change.cue !== "set");
  const thanks = JUST_THANKS.test(said) && !POINTS_BACK.test(said);
  if (!cancelled && !thanks && (changesOnly || POINTS_BACK.test(said))) {
    const accepts = ACCEPTS.test(said);
    const theirs = older.filter((section) => !isOurs(section.from));
    for (const section of accepts ? [...theirs, ...older.filter((s) => isOurs(s.from))] : theirs) {
      const found = finder.find(section.request);
      if (drafts(found).length === 0) continue;
      follow(lines, found, matcher, false);
      read.push(section);
      break;
    }
  }
  follow(lines, newest, matcher, read.length > 1);

  const ignored = sections.flatMap((section): Ignored[] => {
    if (read.includes(section)) return section.aside;
    const rows = [...section.header, ...section.body];
    if (rows.length === 0) return [];
    return [{ ...spanOfRows(rows), reason: isOurs(section.from) ? "Our earlier reply" : "Older message in the thread" }];
  });
  ignored.push(...finder.empty.map((row) => ({ start: row.start, end: row.end, reason: "Quantity is zero" })));
  return { drafts: lines, ignored: ignored.sort((a, b) => a.start - b.start), read };
}
