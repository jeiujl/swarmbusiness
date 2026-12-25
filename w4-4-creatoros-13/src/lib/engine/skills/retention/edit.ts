import { ASK_WORDS } from "../../lexicons/retention";
import { capitalize, countWords } from "../../text";
import type { VoiceProfile } from "../../types";
import { askKind, clausesOf, joinClauses, readAnnouncement, roleOf, type Clause } from "./clauses";
import { breathLimit, comfortable, endingStart, isAbstract, isPicture, isWarmUp, lateResult, repeatsOf } from "./issues";
import { completesThought, isResult, isSelfContained, nameSubject } from "./result";
import { bare, figuresOf, keysOf, tidy, type Script } from "./script";
import { secondsFor } from "./time";
import { splitRunOn, trimFiller, withoutAside, withoutSecondSubject, type Speech } from "./trim";

export type Reason =
  | { kind: "greeting" | "throat" | "reaction" | "goodbye" | "step" | "moved-up" }
  | { kind: "announced" | "named"; topic: string }
  | { kind: "opens-here"; seconds: number }
  | { kind: "asks"; asks: number; waves: boolean; isPlain: boolean }
  | { kind: "repeat"; of: string }
  | { kind: "abstract"; idea: string }
  | { kind: "filler" | "aside"; words: string[] }
  /** `isStyle`: short enough for most people, and still longer than this one talks. */
  | { kind: "split"; words: number; into: number; isStyle: boolean };

/** One line of the original and what became of it. */
export interface Draft {
  /** Its place in the original, from 0. */
  at: number;
  before: string;
  /** The sentences that take its place. Empty when it was cut. */
  texts: string[];
  reasons: Reason[];
}

const isLive = (draft: Draft) => draft.texts.length > 0;
const saidBy = (draft: Draft) => draft.texts.join(" ");

function cut(draft: Draft, reason: Reason) {
  draft.texts = [];
  draft.reasons = [reason];
}

/* ---------------------------- The opening ------------------------------ */

const isDrop = (clause: Clause, speech: Speech) => /^(?:greeting|throat)$/.test(roleOf(clause.text, speech.isOwnPhrase));

interface Opening {
  hasHello: boolean;
  /** What was said before the subject was announced. */
  said: Clause[];
  topic: string | null;
  rest: string;
}

/** "Hey guys, my name is Sam and today I'm going to show you how I paid off $18,000", taken apart. */
function readOpening(text: string, speech: Speech): Opening {
  const clauses = clausesOf(text);
  const said: Clause[] = [];
  let hasHello = false;
  for (let at = 0; at < clauses.length; at++) {
    const announced = readAnnouncement(joinClauses([{ joint: "", text: clauses[at]!.text }, ...clauses.slice(at + 1)]));
    if (announced) return { hasHello, said, ...announced };
    if (isDrop(clauses[at]!, speech)) hasHello = true;
    else said.push(clauses[at]!);
  }
  return { hasHello, said, topic: null, rest: "" };
}

/** Works down from the top until something has been said, and remembers what the video said it was about. */
function editOpening(drafts: readonly Draft[], speech: Speech): string | null {
  for (const draft of drafts) {
    const { hasHello, said, topic, rest } = readOpening(draft.before, speech);
    const inOrder = (text: string) => tidy(text, speech.isPunctuated);
    if (topic === null) {
      if (!hasHello) return null;
      if (said.length > 0) {
        draft.texts = [inOrder(joinClauses(said))];
        draft.reasons = [{ kind: "greeting" }];
        return null;
      }
      const isHello = clausesOf(draft.before).some((clause) => roleOf(clause.text, speech.isOwnPhrase) === "greeting");
      cut(draft, { kind: isHello ? "greeting" : "throat" });
      continue;
    }
    const news = rest ? inOrder(aboutTopic(rest, topic)) : figuresOf(topic).length > 0 ? inOrder(headline(topic)) : "";
    if (!news && said.length === 0) cut(draft, { kind: "announced", topic });
    else {
      draft.texts = [said.length > 0 ? inOrder(joinClauses(said)) : "", news].filter(Boolean);
      draft.reasons = [{ kind: "announced", topic }];
    }
    return topic;
  }
  return null;
}

/** "how I paid off $18,000 in two years" is better as the thing itself. */
function headline(topic: string): string {
  const story = /^how ((?:I|we) .+)$/i.exec(topic)?.[1];
  return story && isResult(story) ? story : topic;
}

/** "Mine finally worked" needs to say what "mine" is, now that the announcement has gone. */
function aboutTopic(rest: string, topic: string): string {
  if (/^mine\b/i.test(rest) && countWords(topic) <= 4) return rest.replace(/^mine\b/i, `My ${topic.replace(/^(?:my|the|a|an) /i, "")}`);
  return nameSubject(capitalize(rest), topic) ?? rest;
}

/** When the announcement went and nothing left says the subject, the subject goes back in, on its own. */
function nameTopic(drafts: readonly Draft[], topic: string | null, speech: Speech) {
  const announced = drafts.find((draft) => !isLive(draft) && draft.reasons.some((reason) => reason.kind === "announced"));
  if (!topic || !announced) return;
  const root = (key: string) => key.replace(/(?:'s|s|ing)$/, "");
  const known = new Set(keysOf(topic).map(root).filter((key) => key.length > 2));
  if (drafts.flatMap((draft) => draft.texts).slice(0, 4).flatMap(keysOf).some((key) => known.has(root(key)))) return;
  announced.texts = [tidy(topic, speech.isPunctuated)];
  announced.reasons = [{ kind: "named", topic }];
}

/* ---------------------------- The middle ------------------------------- */

function editMiddle(drafts: readonly Draft[], speech: Speech, voice?: VoiceProfile) {
  for (const draft of drafts.filter(isLive)) {
    const texts = draft.texts;
    draft.texts = texts.flatMap((said) => {
      const clauses = clausesOf(said);
      const roles = clauses.map((clause) => roleOf(clause.text, speech.isOwnPhrase));
      const kept = clauses.filter((_, at) => roles[at] !== "throat" && roles[at] !== "reaction");
      if (kept.length < clauses.length) draft.reasons.push({ kind: roles.includes("throat") ? "throat" : "reaction" });
      if (kept.length === 0) return [];
      return tighten(draft, kept.length < clauses.length ? joinClauses(kept) : said, speech, voice);
    });
  }
}

/** Filler out first. A line that's still too long loses its aside, then gets split where a breath would go. */
function tighten(draft: Draft, base: string, speech: Speech, voice?: VoiceProfile): string[] {
  const { text, removed } = trimFiller(base, speech);
  if (removed.length > 0) draft.reasons.push({ kind: "filler", words: removed });
  const isWorked = removed.length > 0 || base !== draft.before;
  const target = isWorked ? comfortable(voice) : breathLimit(voice);
  let line = isWorked ? tidy(text, speech.isPunctuated) : text;
  if (countWords(line) <= target || !speech.isPunctuated) return [line];
  const aside = withoutAside(line);
  if (aside.removed.length > 0) draft.reasons.push({ kind: "aside", words: aside.removed });
  line = withoutSecondSubject(aside.text);
  const pieces = countWords(line) > target ? splitRunOn(line, target) : [line];
  if (pieces.length > 1) draft.reasons.push({ kind: "split", words: countWords(line), into: pieces.length, isStyle: countWords(line) <= breathLimit(voice) });
  return pieces;
}

function cutRepeats(drafts: readonly Draft[]) {
  const all = drafts.flatMap((draft) => draft.texts.map((text) => ({ draft, text })));
  const repeats = repeatsOf(all.map(({ text }) => text));
  for (const draft of drafts) {
    const own = all.flatMap((item, at) => (item.draft === draft ? [{ text: item.text, of: repeats[at] ?? null }] : []));
    const said = own.find(({ of }) => of !== null);
    if (!said) continue;
    draft.texts = own.filter(({ of }) => of === null).map(({ text }) => text);
    const reason: Reason = { kind: "repeat", of: all[said.of!]!.text };
    draft.reasons = isLive(draft) ? [...draft.reasons, reason] : [reason];
  }
}

const MORAL = /^(?:so |and |because |yeah )*(?:it's|it is|that's|this is|it)(?: (?:really|all|just|honestly))* (?:about|comes down to|boils down to)\b/;

/** "It's really about consistency": the story already said it, with a dog in it. */
function cutMorals(drafts: readonly Draft[]) {
  const live = drafts.filter(isLive);
  if (live.filter((draft) => isPicture(saidBy(draft))).length < 3) return;
  for (const draft of live) {
    const said = saidBy(draft);
    if (!MORAL.test(bare(said)) || !isAbstract(said)) continue;
    const idea = /\babout (?:the |your |being |having |building )?([\p{L}-]+)/u.exec(bare(said))?.[1] ?? "that";
    cut(draft, { kind: "abstract", idea });
  }
}

/* ---------------------------- The result first ------------------------- */

const CONNECTIVE = /^(?:and then|and|so|then|but|because) (?=\S)/i;

/** Moves the first result to the top, into the space the introduction left, and says what "it" is. */
function openOnResult(drafts: Draft[], speech: Speech, topic: string | null, startedAt: number) {
  const at = drafts.findIndex((draft) => draft.texts.some(isResult));
  if (at < 1) return;
  let until = at + 1;
  while (until < drafts.length && drafts[until]!.texts.length === 1 && completesThought(drafts[until]!.texts[0]!)) until++;

  const moving = drafts.slice(at, until);
  const [first = "", ...rest] = moving.flatMap((draft) => draft.texts);
  const bareFirst = first.replace(CONNECTIVE, "");
  const opening = speech.isPunctuated ? nameSubject(capitalize(bareFirst), topic) : bareFirst;
  if (!opening || !isSelfContained(opening)) return;

  // It takes the place of the introduction, if there was one. Otherwise the line simply moves up.
  const cutBefore = drafts.slice(0, at).filter((draft) => !isLive(draft));
  const host = cutBefore.find((draft) => draft.reasons.some((reason) => reason.kind === "announced")) ?? cutBefore[0];
  const texts = [opening, ...rest];
  if (host && countWords(texts.join(" ")) <= countWords(host.before)) {
    host.texts = texts;
    host.reasons = [{ kind: "opens-here", seconds: startedAt }];
    for (const draft of moving) cut(draft, { kind: "moved-up" });
    cutLeadUp(drafts, at, host);
    drafts.unshift(...drafts.splice(drafts.indexOf(host), 1));
  } else {
    moving[0]!.texts = [opening, ...moving[0]!.texts.slice(1)];
    moving[0]!.reasons.push({ kind: "opens-here", seconds: startedAt });
    cutLeadUp(drafts, at, moving[0]!);
    drafts.unshift(...drafts.splice(at, until - at));
  }
}

/** "And then I clicked the button." only led up to the result, and the result has left. */
function cutLeadUp(drafts: readonly Draft[], at: number, opening: Draft) {
  const before = drafts.slice(0, at).filter(isLive).at(-1);
  if (!before || before === opening) return;
  const said = saidBy(before);
  if (/^(?:and then|then|so then|and so|and) i /.test(bare(said)) && countWords(said) <= 8 && figuresOf(said).length === 0) cut(before, { kind: "step" });
}

/* ---------------------------- The ending ------------------------------- */

/** Words of their own in an ask: "tool" in "let me know which tool to test next". */
const ownWords = (text: string) => keysOf(text).filter((key) => !ASK_WORDS.has(key)).length;

const WORTH: Readonly<Record<string, number>> = { link: 6, message: 6, comment: 4, save: 3, share: 3, follow: 2, like: -9 };

const POLITELY = /^(?:(?:so|and|also|please do|please|as always|remember to|be sure to|make sure to|make sure you|don't forget to|do not forget to|go ahead and|just|feel free to|you know what to do),? )+/i;

/** "don't forget to like and follow for more tips" to "Follow for more tips." */
function plainAsk(text: string, speech: Speech): string {
  const ask = text.trim().replace(POLITELY, "");
  const afterLike = /^(?:like|like this|like the video|give (?:it|this) a like|hit (?:the |that )?like(?: button)?|smash (?:the |that )?like(?: button)?|double tap)(?:,? and|,) ?(.+)$/i.exec(ask)?.[1];
  return tidy((afterLike ?? ask).replace(POLITELY, ""), speech.isPunctuated);
}

/** Leaves one ask at the end: the one that's most theirs. */
function editEnding(drafts: readonly Draft[], speech: Speech) {
  const clauses = drafts.flatMap((draft) => clausesOf(draft.before).map((clause) => ({ draft, text: clause.text })));
  const asks = clauses.filter(({ text }) => askKind(text));
  const waves = clauses.some(({ text }) => roleOf(text, speech.isOwnPhrase) === "goodbye");
  const isDouble = asks.some(({ text }) => /\blike\b.*\b(?:follow|subscribe|share|comment)\b/.test(bare(text)));
  if (asks.length <= 1 && !waves && !isDouble) return;

  const worth = (text: string) => WORTH[askKind(text)!]! + Math.min(ownWords(text), 4) * 3;
  const [best] = [...asks].sort((a, b) => worth(b.text) - worth(a.text));
  const count = asks.length + (isDouble ? 1 : 0);
  const isPlain = best !== undefined && ownWords(best.text) === 0;
  for (const draft of drafts) {
    const reason: Reason = asks.some((ask) => ask.draft === draft) ? { kind: "asks", asks: count, waves, isPlain } : { kind: "goodbye" };
    if (draft !== best?.draft) cut(draft, reason);
    else {
      const kept = plainAsk(best.text, speech);
      if (kept === draft.before) continue;
      draft.texts = [kept];
      draft.reasons = [reason];
    }
  }
}

/* ---------------------------- All of it -------------------------------- */

/** Cuts and moves. Every word left was in the original, except the subject's name where "it" used to be. */
export function editScript(script: Script, speech: Speech, voice?: VoiceProfile): Draft[] {
  const said = script.lines.map((line) => line.text);
  const all = said.map((before, at): Draft => ({ at, before, texts: [before], reasons: [] }));
  const ending = endingStart(said, speech);
  const body = all.slice(0, ending);
  const last = all.slice(ending);
  if (body.every((draft) => isWarmUp(draft.before, speech))) return all;

  const late = lateResult(said, speech);
  const topic = editOpening(body, speech);
  editMiddle(body, speech, voice);
  for (const draft of body) if (!isLive(draft)) draft.reasons = draft.reasons.slice(0, 1);
  cutRepeats(body);
  cutMorals(body);
  if (late !== null) openOnResult(body, speech, topic, secondsFor(countWords(said.slice(0, late).join(" "))));
  nameTopic(body, topic, speech);
  startClean(body, speech);
  editEnding(last, speech);
  putBackNumbers(body);
  return [...body, ...last];
}

/** Whatever else goes, every number the creator said is still in there. */
function putBackNumbers(drafts: readonly Draft[]) {
  const left = new Set(drafts.flatMap((draft) => draft.texts).flatMap(figuresOf));
  for (const draft of drafts) {
    if (figuresOf(draft.before).every((value) => left.has(value))) continue;
    draft.texts = [draft.before];
    draft.reasons = [];
  }
}

/** Nothing comes before the first line any more, so it can't start with "So" or "But". */
function startClean(drafts: readonly Draft[], speech: Speech) {
  const first = drafts.find(isLive);
  if (!first || first === drafts[0] || !speech.isPunctuated || speech.isOwnPhrase(first.texts[0]!)) return;
  const [opening = "", ...rest] = first.texts;
  const clean = capitalize(opening.replace(/^(?:And then|And|So|Then|But),? (?=\S)/, ""));
  if (clean === opening) return;
  first.texts = [clean, ...rest];
  if (first.reasons.length === 0) first.reasons.push({ kind: "filler", words: [opening.slice(0, opening.length - clean.length).trim()] });
}
