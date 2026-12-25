import { MACHINE_WORDS } from "../../lexicons/ai-tells";
import { fold, plural } from "../../text";
import type { AvoidTerm, Span, VoiceOverrides } from "../../types";
import type { Corpus, SpokenDoc } from "./corpus";
import { stem } from "./vocabulary";

/** A word the creator holds up to laugh at. */
export interface Mocked extends Span {
  term: string;
  doc: number;
}

/** `You said the word elevate`, `if I hear the word "hustle"`. */
const THE_WORD = /\b(?:the|that|this) (?:word|phrase|term|expression)s? ["'\u201C\u2018]?([\p{L}][\p{L}'\u2019-]*)/giu;
/** `the friend who says "game-changer" out loud`, `stop saying "hey guys"`. */
const SAYS_QUOTED =
  /\b(?:say|says|said|saying|use|uses|used|using|write|writes|call|calls|calling|type|types|hear|heard)\b[^.!?\n"\u201C]{0,24}["\u201C]([^"\u201D\n.!?]{2,40})["\u201D]/giu;
/** What has to be nearby before a quoted phrase counts as mockery and not as a claim. */
const SCORN =
  /\b(?:out loud|never|cringe|cringing|hate|stop|ban|banned|please|ever again|one more time|the word|if i hear|friend who|people who|anyone who|scream|allergic|roll my eyes|eye roll|run|unironically|with a straight face|nobody|no one)\b/i;

export function findMocked(corpus: Corpus): Mocked[] {
  const found: Mocked[] = [];
  corpus.docs.forEach((doc, index) => {
    const add = (term: string, start: number) => {
      const key = fold(term);
      if (!key || found.some((item) => item.doc === index && item.start === start)) return;
      found.push({ term: key === fold(term) ? term.toLowerCase() : key, doc: index, start, end: start + term.length });
    };
    for (const match of doc.text.matchAll(THE_WORD)) {
      add(match[1]!, match.index + match[0].length - match[1]!.length);
    }
    for (const match of doc.text.matchAll(SAYS_QUOTED)) {
      const term = match[1]!.replace(/[,;:\s]+$/, "");
      const around = doc.text.slice(Math.max(0, match.index - 60), match.index + match[0].length + 40);
      if (term.split(/\s+/).length > 4 || !SCORN.test(around)) continue;
      add(term, match.index + match[0].lastIndexOf(match[1]!));
    }
  });
  return found;
}

const MAX_NEVER_USED = 8;

/** Everything said in one transcript, with endings taken off, ready to search. */
const spokenRoots = (doc: SpokenDoc) => ` ${doc.words.map((word) => stem(word.key.replace(/-/g, " "))).join(" ")} `;
const rootOf = (term: string) => ` ${fold(term).split(" ").map(stem).join(" ")}`;

export function buildAvoidList(corpus: Corpus, mocked: readonly Mocked[], creatorName: string, overrides: VoiceOverrides): AvoidTerm[] {
  const name = creatorName.trim().split(/\s+/).filter((part) => !/^(?:dr|mr|mrs|ms|prof)\.?$/i.test(part))[0];
  const never = name ? `${name} never says it` : "you never say it";
  const removed = new Set((overrides.avoidRemoved ?? []).map(fold));
  const terms: AvoidTerm[] = [];
  const add = (term: AvoidTerm) => {
    const key = fold(term.term);
    if (key && !terms.some((item) => fold(item.term) === key) && !removed.has(key)) terms.push(term);
  };

  for (const item of mocked) {
    add({ term: item.term, source: "mocked", reason: `${name || "You"} ${name ? "quotes" : "quote"} it to make fun of it in ${corpus.docs[item.doc]!.name}.` });
  }
  const added = (overrides.avoidAdded ?? []).map((term) => term.trim()).filter(Boolean);
  if (corpus.isEnglish && corpus.words > 0) {
    const spoken = corpus.docs.map(spokenRoots);
    const unused = MACHINE_WORDS.filter(
      (term) => !removed.has(fold(term)) && !terms.some((item) => fold(item.term) === fold(term)) && !spoken.some((text) => text.includes(rootOf(term))),
    );
    const where = corpus.docs.length === 1 ? `in ${corpus.docs[0]!.name}` : `in ${plural(corpus.docs.length, "transcript")}`;
    for (const term of unused.slice(0, MAX_NEVER_USED)) {
      add({ term, source: "never-used", reason: `Common in machine-written copy, and ${never} ${where}.` });
    }
  }
  // Added last so they show at the end, but they win over a word already listed for another reason.
  for (const term of added) {
    const at = terms.findIndex((item) => fold(item.term) === fold(term));
    if (at >= 0) terms.splice(at, 1);
    add({ term, source: "creator", reason: `${name || "You"} added it.` });
  }
  return terms;
}
