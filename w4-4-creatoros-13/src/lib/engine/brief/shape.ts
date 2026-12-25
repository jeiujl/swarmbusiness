import {
  ADJECTIVES,
  ADVERBS,
  BE,
  CLAUSE_OPENERS,
  COMPOUND_HEADS,
  CONJUNCTIONS,
  DETERMINERS,
  DO,
  FOREIGN,
  HAVE,
  INDEFINITES,
  MODALS,
  NOUN_OR_VERB,
  OBJECT_PRONOUNS,
  PREPOSITIONS,
  QUESTION_WORDS,
  SUBJECT_PRONOUNS,
} from "./words";
import { guessBase, isVerb, readVerb } from "./verbs";

/**
 * What kind of phrase somebody typed.
 *
 * - `thing`: names something. "the planner that fills your calendar"
 * - `doing`: starts with an -ing verb. "growing potatoes in a bag"
 * - `clause`: "whether melatonin helps", "how to fix a tap", "why bread is flat"
 * - `order`: tells someone what to do. "Start it breast side down"
 * - `statement`: a whole sentence. "one click gives you a month of posts"
 * - `question`: "Can you freeze rice?"
 * - `action`: a verb with nobody doing it. "saves you ten hours", "ran it for a week"
 * - `quality`: describes. "free forever"
 * - `loose`: can't be placed inside a sentence
 */
export type PhraseShape =
  | "empty"
  | "thing"
  | "doing"
  | "clause"
  | "order"
  | "statement"
  | "question"
  | "action"
  | "quality"
  | "loose";

/** A statement taken apart: "a stronger gummy" + "works" + "better". */
export interface Clause {
  subject: string;
  /** Between the subject and the verb: "never" in "you never need a designer". */
  adverb: string;
  /** The first verb word, spelled out: "is" for "it's". */
  verb: string;
  rest: string;
  negative: boolean;
}

export interface Reading {
  shape: PhraseShape;
  clause: Clause | null;
}

interface Token {
  raw: string;
  word: string;
}

const NUMBER_WORDS = new Set(
  (
    "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen " +
    "nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million dozen couple"
  ).split(" "),
);

export function isNumber(word: string): boolean {
  return /^[$£€]?\d/.test(word) || word.split("-").every((part) => NUMBER_WORDS.has(part));
}

const PLAIN_WORD = /^[a-z\d]+$/i;
const EDGES = /^[^\p{L}\p{N}$£€]+|[^\p{L}\p{N}%]+$/gu;

function tokenize(text: string): Token[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((raw) => ({ raw, word: PLAIN_WORD.test(raw) ? raw.toLowerCase() : raw.toLowerCase().replace(EDGES, "") }));
}

const SHORT_FORMS: Record<string, string> = { "'s": "is", "'re": "are", "'m": "am", "'ve": "have", "'ll": "will", "'d": "would" };

/** "it's" is a subject and a verb in one word. */
function splitShortForm(word: string): { subject: string; verb: string } | null {
  const match = /^(i|you|we|they|he|she|it|that|there|everyone|nobody|what|who|here)('s|'re|'m|'ve|'ll|'d)$/.exec(word);
  return match ? { subject: match[1]!, verb: SHORT_FORMS[match[2]!]! } : null;
}

function isAuxiliary(word: string): boolean {
  return BE.has(word) || MODALS.has(word) || DO.has(word) || HAVE.has(word);
}

function isPlural(word: string): boolean {
  return /^(?:people|men|women|children|feet|teeth|mice|folks|fish|sheep|cattle|police|staff)$/.test(word) || /[^su']s$/.test(word);
}

/** Words that can't come straight after a noun doing the work of a noun phrase, so the word before them is a verb. */
function startsObject(word: string): boolean {
  return (
    DETERMINERS.has(word) || OBJECT_PRONOUNS.has(word) || SUBJECT_PRONOUNS.has(word) || INDEFINITES.has(word) || isNumber(word)
  );
}

/** "getting paid", "feels rushed": the second word describes, it doesn't act. */
const LINKING = /^(?:get|gets|got|getting|gotten|feel|feels|felt|feeling|look|looks|seem|seems|stay|stays|staying|be|being)$/;
/** And the other way round: "saves time" has an object, not a second verb. */
const MOSTLY_NOUNS = /^(?:time|water|weight|work|sleep|space|place|market|people|help|result|name|food|light|shape|stress|face|hand|oil|salt|business)$/;
const SEEMS = /^(?:sounds?|looks?|feels?|smells?|tastes?|seems?)$/;
/** Nouns on paper, verbs nearly every time someone types them. */
const MOSTLY_VERBS = /^(?:works|helps|hurts|worked|helped)$/;

function isFinite(tokens: readonly Token[], index: number): boolean {
  const word = tokens[index]!.word;
  const before = tokens[index - 1]?.word ?? "";
  const after = tokens[index + 1]?.word ?? "";
  if (splitShortForm(word)) return true;
  if (isAuxiliary(word)) return !/^(?:be|been|being|having)$/.test(word);
  if (isAuxiliary(before) || before === "to" || PREPOSITIONS.has(before) || isNumber(before) || LINKING.test(before)) return false;
  if (DETERMINERS.has(before) && !/^(?:this|that|these|those|all|both|most|many)$/.test(before)) return false;

  // "sounds like a brochure": the first word acts, and "like" only joins.
  if (word === "like" && SEEMS.test(before)) return false;
  if (SEEMS.test(word) && after === "like") return true;

  const forms = readVerb(word).map((reading) => reading.form);
  if (forms.length === 0) return /^(?:it|he|she)$/.test(before) && guessBase(word) !== null && !ADVERBS.has(word);
  // "you never need": the subject is one word further back.
  const subject = ADVERBS.has(before) ? (tokens[index - 2]?.word ?? "") : before;
  const byPerson = SUBJECT_PRONOUNS.has(subject) || INDEFINITES.has(subject);
  if (byPerson) return forms.some((form) => form !== "ing");

  const takesObject = startsObject(after) || ADVERBS.has(after);
  if (forms.includes("s")) {
    const base = readVerb(word).find((reading) => reading.form === "s")!.base;
    if (NOUN_OR_VERB.has(base) && !MOSTLY_VERBS.test(word)) return takesObject || actsOnNoun(tokens, index);
    return !ADJECTIVES.has(before) || takesObject;
  }
  if (forms.includes("past") && !forms.includes("base")) {
    // "a website built with one prompt" names a website. "my client built one" is a sentence.
    return !forms.includes("participle") || takesObject || after === "" || MOSTLY_VERBS.test(word);
  }
  return isPlural(subject) && (takesObject || !NOUN_OR_VERB.has(word));
}

/**
 * "cardio burns fat": a plural is almost never the middle of a noun phrase, so
 * with another noun straight after it, it's a verb. "steps beginners skip" is
 * the exception, and gives itself away with a second verb.
 */
function actsOnNoun(tokens: readonly Token[], index: number): boolean {
  const after = tokens[index + 1]?.word ?? "";
  const isNoun = after !== "" && !PREPOSITIONS.has(after) && !CONJUNCTIONS.has(after) && !CLAUSE_OPENERS.has(after) && !isAuxiliary(after);
  // In "small treats add up" and "free throws fall short" the plural is the subject, and the verb comes next.
  return index > 0 && isNoun && !isVerb(after, "base") && !isVerb(tokens[index + 2]?.word ?? "", "base");
}

/** Verbs that need an object. Without one, "mistakes buyers make" is a name for some mistakes. */
const NEEDS_OBJECT = /^(?:make|use|buy|need|want|love|miss|get|hate|regret|see|keep|avoid|say|ask|forget|have|own|order|wear|recommend|do)$/;

function leavesObjectOut(tokens: readonly Token[], verbAt: number): boolean {
  if (verbAt < 2 || !NEEDS_OBJECT.test(tokens[verbAt]!.word)) return false;
  const after = tokens[verbAt + 1]?.word ?? "";
  const takesVerb = after === "to" && isVerb(tokens[verbAt + 2]?.word ?? "", "base");
  return !takesVerb && (after === "" || PREPOSITIONS.has(after) || CLAUSE_OPENERS.has(after));
}

function opensSentence(word: string): boolean {
  return SUBJECT_PRONOUNS.has(word) || INDEFINITES.has(word) || splitShortForm(word) !== null;
}

/** "the app I use", "things nobody tells you": a clause hung on a noun with no "that". */
function startsContactClause(word: string, before: string): boolean {
  if (!/^(?:i|you|we|they|he|she|nobody|everyone|people)$/.test(word)) return false;
  // "things people say" hangs a clause on "things". "Medieval people" doesn't.
  if (word === "people" && !isPlural(before)) return false;
  const joined = CONJUNCTIONS.has(before) || PREPOSITIONS.has(before) || DETERMINERS.has(before) || ADJECTIVES.has(before);
  return !joined && !isNumber(before) && !isAuxiliary(before);
}

/** The verb the whole sentence hangs on, or -1. Skips the ones inside "that fills…" or "I use…". */
function mainVerb(tokens: readonly Token[], from: number): number {
  let inside = false;
  let insideHasVerb = false;
  for (let i = from; i < tokens.length; i++) {
    const { word } = tokens[i]!;
    const before = tokens[i - 1]?.word ?? "";
    // "crispy skin all over, and it was done": the first half has no verb of its own.
    if (!inside && CONJUNCTIONS.has(word) && opensSentence(tokens[i + 1]?.word ?? "")) return -1;
    if (i > 0 && (CLAUSE_OPENERS.has(word) || startsContactClause(word, before))) {
      inside = true;
      insideHasVerb = false;
      continue;
    }
    if (inside && splitShortForm(word)) {
      insideHasVerb = true;
      continue;
    }
    if (!isFinite(tokens, i)) continue;
    if (inside && !insideHasVerb) {
      insideHasVerb = true;
      continue;
    }
    if (inside && CONJUNCTIONS.has(before)) continue;
    return leavesObjectOut(tokens, i) ? -1 : i;
  }
  return -1;
}

function join(tokens: readonly Token[]): string {
  return tokens.map((token) => token.raw).join(" ");
}

/** Belongs to the verb. The "late" in "eating late is bad" belongs to the eating. */
const BESIDE_VERB = /^(?:not|never|always|often|sometimes|usually|actually|really|just|only|still|already|probably|definitely|honestly|basically|simply|rarely|hardly|nearly|almost)$/;

function takeApart(tokens: readonly Token[], verbAt: number): Clause {
  const { word, raw } = tokens[verbAt]!;
  const short = splitShortForm(word);
  const negativeWord = /n't$|^cannot$/.test(word);
  const spelled = negativeWord ? word.replace(/^can't$|^cannot$/, "can").replace(/^won't$/, "will").replace(/n't$/, "") : word;
  const rest = tokens.slice(verbAt + 1);
  const says = [tokens[verbAt - 1]?.word, rest[0]?.word];
  const adverbAt = verbAt > 1 && BESIDE_VERB.test(says[0]!) ? verbAt - 1 : verbAt;
  return {
    subject: short ? raw.slice(0, raw.indexOf("'")) : join(tokens.slice(0, adverbAt)),
    adverb: join(tokens.slice(adverbAt, verbAt)),
    verb: short ? short.verb : spelled,
    rest: join(rest[0]?.word === "not" ? rest.slice(1) : rest),
    negative: negativeWord || says.includes("not") || says.includes("never"),
  };
}

/** Nouns that turn into orders with the right word after them: "start with basil", "look for the crack". */
const PHRASAL_ORDER =
  /^(?:start (?:with|by|at|from)|look (?:at|for|out|up)|wait (?:for|until)|ask for|listen to|talk to|switch to|stick (?:to|with)|cut (?:out|back|down)|turn (?:off|on|up|down)|check (?:for|with|in)|sign up|set up|plan for|move on|use up|step away|walk away|write to|open with|lead with|begin (?:with|by))$/;

function isOrder(tokens: readonly Token[]): boolean {
  const [first, second] = tokens;
  // Nobody is told to cost something: "cost me £400" is what happened.
  if (!first || first.word === "cost") return false;
  if (/^(?:don't|please|let's|never|always|just)$/.test(first.word)) return tokens.length > 1;
  if (first.word === "do" && second?.word === "not") return true;
  if (first.word === "be") return tokens.length > 1;
  if (/^\d+x$/.test(first.word) && second) return DETERMINERS.has(second.word);
  if (!isVerb(first.word, "base")) return false;
  if (!second) return !NOUN_OR_VERB.has(first.word);
  const next = second.word;
  if (startsObject(next) || ADVERBS.has(next) || PHRASAL_ORDER.test(`${first.word} ${next}`)) return true;
  // "work out the monthly number", "pay off your overdraft"
  if (/^(?:up|out|off|down|in|on|away|back|over|aside)$/.test(next) && startsObject(tokens[2]?.word ?? "")) return true;
  if (/^(?:stop|start|try|keep|avoid|quit|consider|practise|practice)$/.test(first.word) && isVerb(next, "ing")) return true;
  if (NOUN_OR_VERB.has(first.word)) return false;
  return !CONJUNCTIONS.has(next);
}

function readDoing(tokens: readonly Token[]): boolean {
  const [first, second, third] = tokens;
  // "potty training a toddler", "batch cooking your lunches"
  if (first && second && third && isVerb(second.word, "ing") && DETERMINERS.has(third.word) && !DETERMINERS.has(first.word)) return true;
  if (!first || !isVerb(first.word, "ing")) return false;
  if (!second) return true;
  return !COMPOUND_HEADS.has(second.word);
}

/** "saves you ten hours", "ran it for a week", "will replace your accountant". */
function isAction(tokens: readonly Token[]): boolean {
  const [first, second] = tokens;
  if (!first || !second) return false;
  if (LINKING.test(first.word)) return !isVerb(first.word, "ing");
  if (MODALS.has(first.word)) return isVerb(second.word, "base") || second.word === "be";
  const forms = readVerb(first.word).map((reading) => reading.form);
  if (forms.includes("s") && !NOUN_OR_VERB.has(readVerb(first.word)[0]!.base)) return true;
  if (forms.includes("s")) return startsObject(second.word);
  // "tested the app" is something done. "roasted chicken thighs" is dinner.
  if (!forms.includes("past")) return false;
  const next = second.word;
  return startsObject(next) || ADVERBS.has(next) || PREPOSITIONS.has(next) || !forms.includes("participle");
}

function isInvertedQuestion(tokens: readonly Token[]): boolean {
  const [first, second] = tokens;
  if (!first || !second || !isAuxiliary(first.word) || first.word === "be" || first.word === "having") return false;
  if (first.word === "do" && second.word === "not") return false;
  if (HAVE.has(first.word)) return SUBJECT_PRONOUNS.has(second.word);
  if (first.word === "don't") return SUBJECT_PRONOUNS.has(second.word);
  return !isVerb(second.word, "base") || startsObject(second.word) || NOUN_OR_VERB.has(second.word);
}

/** "how do I", "why is my": the verb comes before the subject. */
function asksDirectly(tokens: readonly Token[]): boolean {
  const next = tokens[1]?.word ?? "";
  if (splitShortForm(tokens[0]!.word)) return true;
  if (/^(?:is|are|was|were|do|does|did|can|could|should|would|will|has|have)$/.test(next)) {
    return next !== "have" && !/^(?:who|which)$/.test(tokens[0]!.word);
  }
  return false;
}

const ONLY_ASCII = /^[\x20-\x7E\s]*$/;

export function isForeign(text: string): boolean {
  if (!ONLY_ASCII.test(text)) {
    const letters = text.match(/\p{L}/gu)?.length ?? 0;
    const latin = text.match(/\p{Script=Latin}/gu)?.length ?? 0;
    if (latin < letters * 0.7) return true;
  }
  const found = tokenize(text).map((token) => token.word);
  const foreign = found.filter((word) => FOREIGN.has(word)).length;
  const english = found.filter(
    (word) => DETERMINERS.has(word) || PREPOSITIONS.has(word) || SUBJECT_PRONOUNS.has(word) || isAuxiliary(word) || word === "and",
  ).length;
  return foreign >= 2 && foreign > english;
}

const MAX_WORDS = 34;
const GREETING = /^(?:hi|hey|hello|hiya|test|testing|yes|no|ok|okay|lol|idk|n\/a|none|asdf)$/;

/** Code, stray brackets, 3,000 letters in a row: nothing a sentence can be built around. */
function isUnreadable(text: string, tokens: readonly Token[]): boolean {
  const withoutSlots = text.replace(/\[[a-z][^[\]]*\]/gi, "");
  return (
    tokens.length > MAX_WORDS ||
    tokens.some((token) => token.raw.length > 32 && !token.raw.includes("-")) ||
    /[<>\\^*{}|=~`[\]]|\w\("/.test(withoutSlots) ||
    !/\p{L}/u.test(text) ||
    (tokens.length === 1 && GREETING.test(tokens[0]!.word)) ||
    isForeign(text)
  );
}

/**
 * What the form field asked for. "cut the sugar" is advice, "cut my editing in
 * half" is what happened, and "puppies bite" in a box for claims is a claim.
 */
export type Expect = "anything" | "past" | "statement";

/** The word most likely to be the verb, when we know there is one: "slips" in "the rug slips". */
function likelyVerb(tokens: readonly Token[]): number {
  for (let i = 1; i < tokens.length; i++) {
    const { word } = tokens[i]!;
    const before = tokens[i - 1]!.word;
    if (CLAUSE_OPENERS.has(word)) return -1;
    // "the outside burns": after "the", a place is a thing.
    const isPlace = PREPOSITIONS.has(before) && !DETERMINERS.has(tokens[i - 2]?.word ?? "");
    if (splitShortForm(before) || DETERMINERS.has(before) || isPlace || ADJECTIVES.has(before) || isNumber(before) || CONJUNCTIONS.has(before)) continue;
    const forms = readVerb(word).map((reading) => reading.form);
    const subject = ADVERBS.has(before) ? (tokens[i - 2]?.word ?? "") : before;
    const takesBase = isPlural(subject) || /^(?:you|we|they|i)$/.test(subject);
    // In "whitening strips sting" the plural is who does it, and the verb is still to come.
    const next = tokens[i + 1]?.word ?? "";
    // In "the tap runs dry" the next word only looks like one.
    const isSubject = NOUN_OR_VERB.has(baseOfS(word)) && !MOSTLY_VERBS.test(word) && isVerb(next, "base") && !MOSTLY_NOUNS.test(next) && !ADJECTIVES.has(next);
    if ((forms.includes("s") && !isSubject) || (takesBase && forms.includes("base") && word !== "like")) return i;
  }
  return -1;
}

const baseOfS = (word: string) => readVerb(word).find((reading) => reading.form === "s")?.base ?? "";

/** The first verb that could carry the sentence. "The terms change after you've signed" hangs on "change". */
function statementVerb(tokens: readonly Token[], verbAt: number): number {
  const early = likelyVerb(tokens);
  if (verbAt < 1) return early;
  const later = tokens.slice(early + 1, verbAt + 1).some(({ word }) => /^(?:after|before|until|when|if|because|while|once|since)$/.test(word));
  return early > 0 && early < verbAt && later ? early : verbAt;
}

function readsAsPast(tokens: readonly Token[]): boolean {
  const [first, second] = tokens;
  return !!first && !!second && isVerb(first.word, "past") && isAction(tokens);
}

export function readShape(text: string, expect: Expect = "anything"): Reading {
  const tokens = tokenize(text).filter((token) => token.word || token.raw);
  const first = tokens[0]?.word ?? "";
  const only = (shape: PhraseShape): Reading => ({ shape, clause: null });

  if (tokens.length === 0) return only("empty");
  if (isUnreadable(text, tokens)) return only("loose");

  if (QUESTION_WORDS.has(first) || splitShortForm(first)?.subject === "what" || splitShortForm(first)?.subject === "who") {
    return only(/\?$/.test(text) || (first !== "whether" && first !== "if" && asksDirectly(tokens)) ? "question" : "clause");
  }
  // "did it every morning" in the box for what happened isn't asking anything.
  if (/\?$/.test(text) || (expect !== "past" && isInvertedQuestion(tokens))) return only("question");
  if (expect === "past" && readsAsPast(tokens)) return only("action");

  const verbAt = mainVerb(tokens, 0);
  if (expect === "statement") {
    const at = statementVerb(tokens, verbAt);
    if (at > 0) return { shape: "statement", clause: takeApart(tokens, at) };
  }
  if (isOrder(tokens)) return only("order");

  if (verbAt > 0 || (verbAt === 0 && splitShortForm(first))) {
    return { shape: "statement", clause: takeApart(tokens, verbAt) };
  }
  if (readDoing(tokens)) return only("doing");
  if (isAction(tokens)) return only("action");
  if (first === "to" && isVerb(tokens[1]?.word ?? "", "base")) return only("order");
  if (ADJECTIVES.has(first) && tokens.slice(1).every((token) => ADVERBS.has(token.word) || PREPOSITIONS.has(token.word) || /^(?:and|you|me|everyone|beginners)$/.test(token.word))) {
    return only("quality");
  }
  if (isVerb(first, "base") && !NOUN_OR_VERB.has(first)) return only("order");
  return only("thing");
}
