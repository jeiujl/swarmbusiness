import { asQuestion, fromFigure, readPhrase, trimTail } from "../../brief";
import { gist, sharesGist, type Material } from "../../brief/material";
import { capitalize, countWords, findSlots, fold, normalize, sentences, stop } from "../../text";
import type { CarouselInput } from "../../types";
import { rankHooks } from "../hook-scorer";
import { bare, fitBody, fitsHeadline, MAX_HEADLINE_WORDS, subjectOf } from "./deck";

/** The first slide: a hook written to be said, set as a headline and one line under it. */
export interface Cover {
  headline: string;
  body: string;
}

const TAKES = 3;
/** How far below the best line another take may go for something new. */
const CLOSE_ENOUGH = 22;

/**
 * The hook the creator picked, or the strongest one that has no gap in it and
 * doesn't say what the cover of an earlier take said.
 */
export function hookFor({ voice, brief, hook, variant = 0 }: CarouselInput): string {
  const picked = normalize(hook ?? "").replace(/\n+/g, " ");
  if (countWords(picked) > 0) return picked;
  const turn = ((variant % TAKES) + TAKES) % TAKES;
  const ranked = Array.from({ length: TAKES }, (_, at) => rankHooks({ voice, brief, variant: variant - turn + at }).hooks);
  const complete = ranked.map((hooks) => hooks.filter((item) => findSlots(item.text).length === 0));
  const best = Math.max(0, ...complete.flat().map((item) => item.score.total));
  const covers: string[] = [];
  for (let at = 0; at <= turn; at++) {
    const options = [...complete[at]!, ...complete.flat()];
    // "Can you get rid of slugs?" and "Would you try getting rid of slugs?" make the same slide.
    const isNew = ({ text }: { text: string }) => !covers.some((cover) => sharesGist(text, gist(cover)));
    const fresh = options.find((item) => isNew(item) && item.score.total >= best - CLOSE_ENOUGH) ?? options.find((item) => !covers.includes(item.text));
    covers.push((fresh ?? options[0] ?? ranked[at]![0])?.text ?? "[your first line]");
  }
  return covers[turn]!;
}

/** "Do you really need [the thing everyone swears by]?" to "Do you really need this?", with the gap underneath. */
function fromGap(text: string): Cover | null {
  const [, lead = "", gap = "", mark = ""] = /^([^[\]]+ )(\[[^[\]]+\])([.?]?)$/.exec(text) ?? [];
  return gap && fitsHeadline(`${lead}this`) ? { headline: `${lead}this${mark === "?" ? "?" : ""}`, body: gap } : null;
}

/** Needs the words in front of it: "Two of them had a deadline." */
const BROKEN_FIGURE = /\bof (?:them|those|these)\b/i;
/** Starts with somebody nobody has met, so the subject has to go on top. */
const NEEDS_SUBJECT = /^(?:(?:\S+ )?\S+ of them|they|them|it) (?!is it\b)/i;
/** Things that happen to people. "Can you wake up at three every morning?" isn't the question. */
const HAPPENS_TO_THEM = /^(?:waking|losing|failing|forgetting|worrying|feeling|falling|snoring|struggling|running out|getting (?:stuck|ignored|ghosted|fired|dumped|sacked)|not )/i;

/** The topic as a question, when it's one people would ask. */
export function questionOf({ topic }: Material): string | null {
  return HAPPENS_TO_THEM.test(topic.text) ? null : asQuestion(topic);
}

const ask = (text: string) => `${capitalize(bare(text).replace(/\?$/, ""))}?`;

/** "Everyone says you need an oven" makes a better headline as "You need an oven?" */
const BELIEF =
  /^(?:okay,? so |so )?((?:everyone|everybody|people|they|many people|most people)(?: (?:will|always))* (?:says?|believes?|thinks?)|it is (?:easy|tempting) to (?:believe|think)|you may well have been told)(?: that)? (.+)$/i;
const TOLD = /^(?:okay,? so |so )?(you've been told|you have been told)(?: that)? (.+)$/i;
const PRODUCT_SAYS = /^(?:okay,? so |so )?((?:this|the|my|a|an) .{2,40}?) says(?: that)? (.+)$/i;

function fromBelief(text: string): Cover | null {
  const line = bare(text);
  const [, who = "", belief = ""] = BELIEF.exec(line) ?? [];
  if (belief && fitsHeadline(belief)) return { headline: ask(belief), body: stop(`${capitalize(who)} so`) };
  const [, , told = ""] = TOLD.exec(line) ?? [];
  if (told && fitsHeadline(told)) return { headline: ask(told), body: "That's what you've been told." };
  const [, product = "", promise = ""] = PRODUCT_SAYS.exec(line) ?? [];
  return promise && fitsHeadline(promise) ? { headline: ask(promise), body: stop(`That's what ${product} says`) } : null;
}

/** "If you run a small business, your followers can tell…": who it's for goes underneath. */
function fromCallout(text: string, m: Material): Cover | null {
  const [, who = "", main = ""] = /^(?:so )?(if you[^,]{3,60}), (.+)$/i.exec(text) ?? [];
  if (!main) return null;
  const inside = fitsHeadline(main) ? { headline: capitalize(bare(main)), body: "" } : splitSentence(main);
  if (!inside) return null;
  const whoFor = `This ${m.speaker.formal ? "is" : "one's"} for you ${who.toLowerCase()}.`;
  return { headline: inside.headline, body: `${inside.body} ${whoFor}`.trim() };
}

/** "This whole roast chicken was done in fifty minutes" to "Done in fifty minutes". */
function fromResult(text: string): Cover | null {
  const [, subject = "", result = ""] = /^((?:this|the|my|a|an) [^,.]{3,50}?) (?:was|were|is|are) (\p{L}+ (?:in|for|under|by) .+)$/iu.exec(bare(text)) ?? [];
  return result && fitsHeadline(result) ? { headline: capitalize(result), body: stop(capitalize(subject)) } : null;
}

/** Leaves half the order out: "Don't grow potatoes in a bag" isn't what "until you've…" was going to say. */
const TURNS_ON_ITS_TAIL = /\b(?:until|unless|without|except|instead of)\b/i;

/** "Two of them had a deadline" from "Two of them had a deadline that nobody said out loud". */
function beforeClause(plain: string, maxWords: number): string | null {
  const [, head = ""] = /^(.+?) (?:that|which|because|when|while) \S+ \S+/i.exec(plain) ?? [];
  return countWords(head) >= 4 && countWords(head) <= maxWords ? head : null;
}

/** "Can you grow potatoes in a bag on a balcony?" to "Can you grow potatoes in a bag?" and "On a balcony." */
function splitSentence(text: string, maxWords = MAX_HEADLINE_WORDS): Cover | null {
  const line = bare(text);
  // "If you have been sleeping badly, worrying" is cut in the wrong place wherever it's cut.
  if (/^(?:so )?if you[^,]{3,60}, /i.test(line)) return null;
  const plain = line.replace(/\?$/, "");
  const head = TURNS_ON_ITS_TAIL.test(line) ? null : (trimTail(plain, maxWords) ?? beforeClause(plain, maxWords));
  if (!head) return null;
  const { clause } = readPhrase(plain);
  // The cut has to come after the verb, or the headline is only half a thought.
  if (clause && countWords(head) <= countWords(clause.subject) + 1) return null;
  const tail = plain.slice(head.length).replace(/^[\s,]+/, "");
  if (!tail || /^(?:into|onto)\b/i.test(tail)) return null;
  return { headline: /\?$/.test(line) ? ask(head) : capitalize(head), body: stop(capitalize(tail)) };
}

/** Two or three short sentences of a hook, as many as a headline can hold. */
function fromSentences(all: readonly string[]): Cover | null {
  let kept = "";
  let used = 0;
  for (const line of all) {
    const longer = `${kept} ${line}`.trim();
    if (!fitsHeadline(longer)) break;
    kept = longer;
    used++;
  }
  // "Listen." alone isn't a headline.
  if (countWords(kept) < 3) return null;
  return { headline: bare(kept), body: all.slice(used).join(" ") };
}

/** Under a hook that says it all: what it's about if the hook doesn't say, or who it's for. */
function underneath(m: Material, hook: string): string {
  const subject = subjectOf(m);
  if (subject && !sharesGist(subject, gist(hook))) return stop(subject);
  const { audience } = m.voice.niche;
  const topic = m.topic.text;
  // "Put it in last" needs to say what "it" is before it says who it's for.
  const needsTopic = !audience || /\b(?:it|them|this|these|those)\b/i.test(hook);
  if (!subject && needsTopic && topic && countWords(topic) <= 12 && !sharesGist(topic, gist(hook))) return stop(capitalize(topic));
  return audience && countWords(audience) <= 10 && !fold(hook).includes(fold(audience)) ? `For ${audience}.` : "";
}

export function writeCover(hook: string, m: Material): Cover {
  const all = sentences(hook).map((item) => item.text);
  const short = fromSentences(all);
  if (short) return { headline: short.headline, body: fitBody(short.body) || underneath(m, hook) };

  const opensAlone = all.length > 1 && countWords(all[0]!) <= 2;
  const opener = opensAlone ? `${stop(all[0]!)} ` : "";
  const [line = "", ...after] = opensAlone ? all.slice(1) : all;
  const found = fromGap(line) ?? fromBelief(line) ?? fromCallout(line, m) ?? fromResult(line) ?? splitSentence(line, MAX_HEADLINE_WORDS - countWords(opener));
  if (found && !NEEDS_SUBJECT.test(hook)) {
    const opened = `${opener}${found.headline}`;
    return { headline: fitsHeadline(opened) ? opened : found.headline, body: fitBody([found.body, ...after].join(" ").trim()) };
  }

  // Nothing in it is short enough to be a headline, so it goes underneath and the subject goes on top.
  const subject = subjectOf(m);
  const figure = fromFigure(line, 6);
  const belief = /\b(?:it|they|them|this|that)\b/i.test(m.claim.text) ? null : asQuestion(m.claim);
  const options = [questionOf(m), figure && capitalize(figure), subject, belief, capitalize(bare(m.topic.text))];
  const headline = options.find((text): text is string => !!text && fitsHeadline(text) && !BROKEN_FIGURE.test(text));
  if (!headline) return { headline: "[this line in eight words or fewer]", body: fitBody(hook) };
  // "Would you try getting rid of slugs?" under "Can you get rid of slugs?" is the same line twice.
  return { headline, body: sharesGist(hook, gist(headline)) ? underneath(m, hook) : fitBody(hook) };
}
