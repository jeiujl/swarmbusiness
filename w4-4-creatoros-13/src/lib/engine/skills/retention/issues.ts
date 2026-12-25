import { ABSTRACT_WORDS, PLAIN_GLUE, TURN_WORDS } from "../../lexicons/retention";
import { AMBIGUOUS_COMMANDS, COMMAND_VERBS, COMMON_WORDS, FLAVOR_WORDS, FUNCTION_WORDS, LEAD_INS } from "../../lexicons/words";
import { RETENTION_ISSUES, type RetentionIssueId } from "../../rubrics";
import { countWords, sum } from "../../text";
import type { VoiceProfile } from "../../types";
import { toneOf } from "../../voice-kit";
import { askKind, clausesOf, readAnnouncement, roleOf } from "./clauses";
import { isResult } from "./result";
import { bare, figuresOf, keysOf } from "./script";
import { secondsFor } from "./time";
import { trimFiller, type Speech } from "./trim";

/* ---------------------------- How long is a breath --------------------- */

const isFlowing = (voice?: VoiceProfile) => !!voice && voice.rhythm.avgWords >= 13;

/** More words than this before a full stop is more than one breath. People who talk in long sentences get longer. */
export const breathLimit = (voice?: VoiceProfile) => (isFlowing(voice) ? 26 : 18);

/** What a line gets split down to once it needs work anyway. */
export function comfortable(voice?: VoiceProfile): number {
  return isFlowing(voice) ? 26 : toneOf(voice, "punchy") >= 70 ? 14 : 18;
}

/* ---------------------------- What each line is doing ------------------ */

/** Everything in it is a greeting, an apology for being late, or the reason for making the video. */
export function isWarmUp(text: string, { isOwnPhrase }: Speech): boolean {
  if (readAnnouncement(text)) return true;
  return clausesOf(text).every((clause) => /^(?:greeting|throat)$/.test(roleOf(clause.text, isOwnPhrase)));
}

/** "Hey guys, welcome back, today I'm going to show you how I paid off $18,000": the good bit is in there, behind a hello. */
const opensSlowly = (text: string, speech: Speech) =>
  isWarmUp(text, speech) || roleOf(clausesOf(text)[0]!.text, speech.isOwnPhrase) === "greeting";

const isAskOrGoodbye = (text: string, { isOwnPhrase }: Speech) =>
  clausesOf(text).every((clause) => /^(?:goodbye|ask|throat)$/.test(roleOf(clause.text, isOwnPhrase)));

/** Where the script stops being about its subject: the first line of the goodbye, or the length of the script. */
export function endingStart(lines: readonly string[], speech: Speech): number {
  let at = lines.length;
  while (at > 1 && isAskOrGoodbye(lines[at - 1]!, speech)) at--;
  return at;
}

const NEGATIVE = /\b(?:stop|don't|do not|never|no|nobody|not|wrong|isn't|aren't|won't|can't)\b/;
/** "Everyone keeps asking me why…" is somebody else's opening line. */
const ASKED_ABOUT = /^(?:so |okay so |ok so )?(?:everyone|everybody|people|a lot of (?:people|you)|loads of (?:people|you)|so many (?:people|of you)|someone|somebody)(?: \S+){0,3} (?:asking|asked|ask|messaging|messaged)\b/;

/** Already opens on something: a number, a question, an order, or "you don't need to". */
function opensStrong(text: string): boolean {
  const said = bare(text);
  if (ASKED_ABOUT.test(said)) return false;
  return figuresOf(text).length > 0 || /\?/.test(text) || NEGATIVE.test(said) || isResult(text);
}

const isOrder = (text: string) => {
  const [first = "", second = ""] = keysOf(text).filter((key, at) => at > 1 || !LEAD_INS.has(key));
  return COMMAND_VERBS.has(first) && (!AMBIGUOUS_COMMANDS.has(first) || FUNCTION_WORDS.has(second));
};

/** Something new to stay for: a number, a question, a turn, a result, or being told what to do. */
export const hasSpark = (text: string) =>
  figuresOf(text).length > 0 || /\?/.test(text) || TURN_WORDS.test(bare(text)) || isOrder(text) || isResult(text);

/** "It's really about consistency and patience": every word that means something is an idea. */
export function isAbstract(text: string): boolean {
  const keys = keysOf(text).filter((key) => !FUNCTION_WORDS.has(key));
  const ideas = keys.filter((key) => ABSTRACT_WORDS.has(key));
  return keysOf(text).length >= 4 && ideas.length > 0 && figuresOf(text).length === 0 && keys.every((key) => ABSTRACT_WORDS.has(key) || PLAIN_GLUE.has(key));
}

/* ---------------------------- Saying it twice -------------------------- */

const stem = (key: string) => key.replace(/(?:'s|s)$/, "");

/** Words for things you could point a camera at. */
const pictures = (text: string) =>
  keysOf(text).filter((key) => key.length > 2 && !FUNCTION_WORDS.has(key) && !COMMON_WORDS.has(key) && !FLAVOR_WORDS.has(key) && !ABSTRACT_WORDS.has(key)).map(stem);

const meaningOf = (text: string) => new Set(keysOf(text).filter((key) => !FUNCTION_WORDS.has(key)).map(stem));

/** Something in it to look at: a number, or two things a camera could find. */
export const isPicture = (text: string) => figuresOf(text).length > 0 || pictures(text).length >= 2;

/** How far back a point can be and still be remembered. */
const LOOK_BACK = 40;

/** For each line, the earlier line it repeats. A short echo right after the line it echoes is timing, not repetition. */
export function repeatsOf(lines: readonly string[]): (number | null)[] {
  const first = new Map<string, number>();
  const meanings = lines.map(meaningOf);
  return lines.map((line, at) => {
    const said = bare(line);
    const size = countWords(line);
    const isNear = (other: number) => at - other <= 2;
    const same = first.get(said);
    if (same === undefined) first.set(said, at);
    else if (said) return size <= 4 && isNear(same) ? null : same;

    const meaning = meanings[at]!;
    if (meaning.size < 2 || size < 4) return null;
    for (let other = at - 1; other >= Math.max(0, at - LOOK_BACK); other--) {
      const known = meanings[other]!;
      const shared = [...meaning].filter((word) => known.has(word)).length;
      const hasNews = figuresOf(line).some((value) => !figuresOf(lines[other]!).includes(value));
      if (!hasNews && shared / meaning.size >= (meaning.size > 3 ? 0.8 : 1)) return other;
    }
    return null;
  });
}

/* ---------------------------- When the result lands -------------------- */

/** The first lines are the hook, if they're any good. */
const DECIDING = 4;
const LATE_SECONDS = 8;
const LATE_SHARE = 0.4;

/** The first result, when it comes long after people have started deciding. */
export function lateResult(lines: readonly string[], speech: Speech): number | null {
  const at = lines.findIndex((line) => isResult(line) && !isWarmUp(line, speech));
  if (at < 1) return null;
  const startOf = (index: number) => secondsFor(sum(lines.slice(0, index).map(countWords)));
  const opening = lines.filter((_, index) => index < 4 && startOf(index) < DECIDING);
  const startsCold = !isWarmUp(lines[0]!, speech) && opening.some(opensStrong);
  const before = startOf(at);
  return !startsCold && before > LATE_SECONDS && before / startOf(lines.length) > LATE_SHARE ? at : null;
}

/* ---------------------------- Every issue on every line ---------------- */

const FLAT_SECONDS = 12;
const LONG_GOODBYE_SECONDS = 5;

const ORDER = RETENTION_ISSUES.map((issue) => issue.id);

export function findIssues(lines: readonly string[], speech: Speech, voice?: VoiceProfile): RetentionIssueId[][] {
  const found = lines.map(() => new Set<RetentionIssueId>());
  const limit = breathLimit(voice);
  const repeats = repeatsOf(lines);
  const ending = endingStart(lines, speech);
  const late = lateResult(lines, speech);
  const seen = new Set<string>();
  let isOpening = true;
  let quiet = 0;

  lines.forEach((line, at) => {
    const issues = found[at]!;
    const isEnding = at >= ending;
    if (isOpening && opensSlowly(line, speech)) issues.add("slow-open");
    isOpening &&= isWarmUp(line, speech);
    if (countWords(line) > limit) issues.add("long-line");
    if (!isEnding && hasFiller(line, speech)) issues.add("filler");
    if (repeats[at] !== null) issues.add("repeat");
    if (at === late) issues.add("late-payoff");
    if (!isEnding && isAbstract(line)) issues.add("abstract");

    const fresh = pictures(line).filter((word) => !seen.has(word));
    for (const word of fresh) seen.add(word);
    const lasts = secondsFor(countWords(line));
    quiet = hasSpark(line) || (fresh.length >= 2 && lasts < FLAT_SECONDS) ? 0 : quiet + lasts;
    if (quiet >= FLAT_SECONDS && !isEnding) {
      issues.add("flat-stretch");
      quiet = 0;
    }
  });

  for (const at of longGoodbye(lines, ending, speech)) found[at]!.add("long-goodbye");
  return found.map((issues) => ORDER.filter((id) => issues.has(id)));
}

function hasFiller(line: string, speech: Speech): boolean {
  if (trimFiller(line, speech).removed.length > 0) return true;
  return clausesOf(line).some((clause) => /^(?:throat|reaction)$/.test(roleOf(clause.text, speech.isOwnPhrase)));
}

/** Lines that wave goodbye or ask for a second thing. One short ask on its own is a good ending. */
function longGoodbye(lines: readonly string[], ending: number, { isOwnPhrase }: Speech): number[] {
  const last = lines.slice(ending);
  const clauses = last.flatMap(clausesOf);
  const waves = clauses.some((clause) => roleOf(clause.text, isOwnPhrase) === "goodbye");
  const asks = clauses.filter((clause) => askKind(clause.text)).length;
  const isLong = secondsFor(sum(last.map(countWords))) > LONG_GOODBYE_SECONDS;
  return waves || (asks > 1 && isLong) || /\blike\b.*\b(?:follow|subscribe)\b/.test(bare(last.join(" "))) ? last.map((_, index) => ending + index) : [];
}
