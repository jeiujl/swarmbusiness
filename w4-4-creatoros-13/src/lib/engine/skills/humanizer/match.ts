import { AI_TELLS, PLAIN_SWAPS, type AiTell } from "../../lexicons/ai-tells";
import { SENTENCE_START } from "../../lexicons/tell-kit";
import { capitalize, fold } from "../../text";
import type { AvoidTerm, VoiceProfile } from "../../types";
import { formsOf } from "./grammar";
import { readDraft, type Reading } from "./read";
import { swap, type Look, type Tell } from "./tell";

/* ---------------------------- Looking phrases up ----------------------- */

/** Words of a phrase lead down the tree one at a time, so a long draft is read once however long the list gets. */
interface Node<T> {
  next: Map<string, Node<T>>;
  /** More than one when the same word means different things in different company. */
  leaves: T[];
}

const newNode = <T>(): Node<T> => ({ next: new Map(), leaves: [] });
const keysOf = (phrase: string) => phrase.toLowerCase().replace(/[-,]/g, " ").split(/\s+/).filter(Boolean);

function plant<T>(root: Node<T>, phrase: string, leaf: T): void {
  let node = root;
  for (const key of keysOf(phrase)) {
    const next = node.next.get(key) ?? newNode<T>();
    node.next.set(key, next);
    node = next;
  }
  node.leaves.push(leaf);
}

interface Match<T> {
  leaf: T;
  start: number;
  end: number;
  /** How many words it took. */
  size: number;
}

/** A phrase may be split by a space, a comma or a hyphen, never by a line break or a full stop. */
const TIGHT = /^[ ,-]{1,3}$/;
/** "Certainly! Here's your caption" is one phrase with a stop in it. */
const LOOSE = /^[ ,.!:-]{1,4}$/;

/** Every phrase that starts at word `at`, longest first. */
function matchesAt<T>(reading: Reading, root: Node<T>, at: number, joins: RegExp): Match<T>[] {
  const { words, flat } = reading;
  const found: Match<T>[] = [];
  let node: Node<T> | undefined = root;
  for (let i = at; i < words.length; i++) {
    const word = words[i]!;
    if (i > at && !joins.test(flat.slice(words[i - 1]!.end, word.start))) break;
    node = node.next.get(word.key);
    if (!node) break;
    found.unshift(...node.leaves.map((leaf) => ({ leaf, start: words[at]!.start, end: word.end, size: i - at + 1 })));
  }
  return found;
}

/* ---------------------------- Honest uses ------------------------------ */

/** Words that stay lower case in a title. */
const SMALL_WORDS = /^(?:a|an|and|the|of|to|in|for|with|on|or|at|by)$/;
const WORD_FOR_WORDS = "word|phrase|term|expression|buzzword|clich[eé]|verb|adjective|line|caption";
const TALKED_ABOUT_BEFORE: readonly RegExp[] = [
  new RegExp(`\\b(?:the|that|this|a|your|my|one|another|favou?rite) (?:${WORD_FOR_WORDS})s? (?:like |such as |is |was |of )?["']?$`, "i"),
  /\b(?:words|phrases|terms|things|buzzwords|clich[eé]s|lines|stuff) (?:like|such as) (?:["'\w-]+(?:,| and| or|, and|, or)? ){0,8}["']?$/i,
  /\b(?:say|says|said|saying|typed?|typing|call(?:s|ed|ing)? (?:it|this|that|him|her|them|me|us|everything)) (?:things like |stuff like )?["']?$/i,
];
/** "Words I never want to read again: delve, elevate and unlock." */
const LISTED_AFTER_WORDS = new RegExp(`\\b(?:${WORD_FOR_WORDS})s?\\b[^.!?\\n]{0,70}(?:[:,]|\\b(?:and|or|like))\\s*["']?$`, "i");
const ENDS_ITEM = /^["']?(?:\s*[,.!?;)]|\s+(?:and|or)\b|\s*$)/i;
const TALKED_ABOUT_AFTER = /^["']? (?:is|was|isn't) (?:not )?(?:a|the|one) (?:\w+ )?(?:word|phrase|verb|term|buzzword)\b/i;

/** "You said the word elevate": the word is being held up, not used. */
function isTalkedAbout({ flat }: Reading, start: number, end: number): boolean {
  const before = flat.slice(Math.max(0, start - 90), start);
  const after = flat.slice(end, end + 40);
  if (LISTED_AFTER_WORDS.test(before) && ENDS_ITEM.test(after)) return true;
  return TALKED_ABOUT_BEFORE.some((pattern) => pattern.test(before)) || TALKED_ABOUT_AFTER.test(after);
}

function isHonest({ flat }: Reading, tell: AiTell, start: number, end: number): boolean {
  const before = flat.slice(Math.max(0, start - 60), start);
  const after = flat.slice(end, end + 80);
  if (tell.onlyBefore && !tell.onlyBefore.test(after)) return true;
  if (tell.onlyAfter && !tell.onlyAfter.test(before)) return true;
  return Boolean(tell.honestAfter?.test(after) || tell.honestBefore?.test(before));
}

const LONGEST_HEADLINE = 120;
/** "Unlock Your Potential in 5 Days": on a line like this, capitals don't mean names. */
function isHeadline({ flat }: Reading, at: number): boolean {
  const start = flat.lastIndexOf("\n", at - 1) + 1;
  const next = flat.indexOf("\n", at);
  const end = next === -1 ? flat.length : next;
  if (end - start > LONGEST_HEADLINE) return false;
  const line = flat.slice(start, end).trim();
  const [, ...rest] = (line.match(/\p{L}[\p{L}']*/gu) ?? []).filter((word) => !SMALL_WORDS.test(word));
  return !line.endsWith(".") && rest.length >= 2 && rest.every((word) => /^\p{Lu}/u.test(word));
}

/** "I run Elevate Fitness" and "coffee at Unlock Café": somebody chose that name. */
function isName(reading: Reading, start: number, end: number): boolean {
  const { flat } = reading;
  // "Nestled in the heart of" isn't a name, whatever comes after it.
  if (!flat.slice(start, end).split(" ").every((word) => /^\p{Lu}[\p{Ll}\d]/u.test(word))) return false;
  const before = flat.slice(Math.max(0, start - 12), start);
  if (/\b(?:at|called|named|visit|meet) $/i.test(before)) return true;
  if (isHeadline(reading, start)) return false;
  // "A Game-Changer" is only shouting.
  if (/\ban? $/i.test(before)) return false;
  const opens = SENTENCE_START.test(before) || /[*_#>|]\s*$|["'(]$/.test(before);
  const next = /^ (?=\p{Lu}\p{Ll})(?!I\b)/u.test(flat.slice(end, end + 3));
  return opens ? next : true;
}

/* ---------------------------- Capitals --------------------------------- */


/** Gives the new words the capitals the old ones had. */
export function likeCase(original: string, replacement: string): string {
  const letters = original.replace(/[^\p{L}]/gu, "");
  if (letters.length > 3 && letters === letters.toUpperCase()) return replacement.toUpperCase();
  const parts = original.split(/[\s-]+/).filter((part) => /\p{L}/u.test(part));
  const big = parts.filter((part) => !SMALL_WORDS.test(part.toLowerCase()));
  const isTitle = big.length > 1 && big.every((part) => /^\p{Lu}/u.test(part));
  if (isTitle) return replacement.split(" ").map((word) => (SMALL_WORDS.test(word) ? word : capitalize(word))).join(" ");
  return /^\P{L}*\p{Lu}/u.test(original) ? capitalize(replacement) : replacement;
}

/* ---------------------------- The shared list -------------------------- */

interface ListedForm {
  tell: AiTell;
  to: string | null;
}

const LIST = newNode<ListedForm>();
for (const tell of AI_TELLS) {
  for (const [form, to] of Object.entries(tell.forms)) plant(LIST, form, { tell, to });
}

function listedTell(reading: Reading, match: Match<ListedForm>): Tell {
  const { tell, to } = match.leaf;
  const { id, category, severity, reason, cutsSentence, vague } = tell;
  const original = reading.text.slice(match.start, match.end);
  // "10x your reach" opens on a figure, so there is no capital to copy.
  const opens = /^\d/.test(original) && /(?:^|[.!?\n]\s*)$/.test(reading.flat.slice(Math.max(0, match.start - 3), match.start));
  const words = to === null ? null : likeCase(original, to);
  return swap({ id, category, severity, reason }, match.start, match.end, words && opens ? capitalize(words) : words, {
    dropsSentence: cutsSentence,
    vague,
  });
}

/* ---------------------------- The creator's own list ------------------- */

interface AvoidedForm {
  term: AvoidTerm;
  /** The form it was found in: "hustling" for "hustle". */
  form: string;
}

function growAvoidTree(voice: VoiceProfile | undefined): Node<AvoidedForm> | null {
  const terms = voice?.avoid.filter((item) => item.source !== "never-used" && keysOf(item.term).length > 0) ?? [];
  if (terms.length === 0) return null;
  const root = newNode<AvoidedForm>();
  for (const term of terms) {
    const key = fold(term.term);
    // "Pieces of content" needs its own repair when "content" is banned.
    const longer = Object.keys(PLAIN_SWAPS).filter((form) => form !== key && ` ${form} `.includes(` ${key} `));
    for (const form of [...formsOf(key), ...longer]) plant(root, form, { term, form });
  }
  return root;
}

/** Left where the creator banned a word and only they know what they'd say. */
export const ANOTHER_WORD = "[another word]";
export const OWN_WORDS = "[your own words]";

const avoidLook = (term: AvoidTerm): Look => ({
  id: `avoid-${fold(term.term).replace(/ /g, "-")}`,
  category: "avoid-list",
  severity: "strong",
  reason: term.reason,
});

/** Another way to say it, for when the first is taken or banned. */
export const SECOND_CHOICE: Readonly<Record<string, string>> = {
  use: "make the most of",
  uses: "makes the most of",
  using: "making the most of",
  used: "made the most of",
  improve: "help",
  improves: "helps",
  improving: "helping",
  improved: "helped",
  smooth: "easy",
  solid: "sturdy",
  "a big help": "very handy",
  "big help": "handy thing",
  "get better": "get good",
  new: "recent",
  useful: "handy",
};

/** Swaps the replacement when it is a word the creator has ruled out as well. */
function allowed(to: string | null, avoided: Node<AvoidedForm> | null): string | null {
  if (to === null || !avoided) return to;
  const isBanned = (text: string) => {
    const reading = readDraft(text);
    return reading.words.some((_, at) => matchesAt(reading, avoided, at, TIGHT).length > 0);
  };
  if (!isBanned(to)) return to;
  // "Is a big help" holds "a big help", so the rest of it can stay.
  const taken = Object.keys(SECOND_CHOICE).filter((word) => ` ${to.toLowerCase()} `.includes(` ${word} `)).sort((a, b) => b.length - a.length)[0];
  const other = taken && to.toLowerCase().replace(taken, SECOND_CHOICE[taken]!);
  return other && !isBanned(other) ? likeCase(to, other) : ANOTHER_WORD;
}

/** What to say instead, if the lists know. `undefined` means a person has to pick. */
function plainSwap(reading: Reading, match: Match<AvoidedForm>, wordAt: number): string | null | undefined {
  const own = PLAIN_SWAPS[match.leaf.form];
  if (own !== undefined) return own;
  const listed = matchesAt(reading, LIST, wordAt, TIGHT).find((item) => item.size >= match.size);
  return listed && listed.size === match.size ? listed.leaf.to : undefined;
}

function avoidedTell(reading: Reading, match: Match<AvoidedForm>, wordAt: number): Tell {
  const { term, form } = match.leaf;
  const to = plainSwap(reading, match, wordAt);
  const original = reading.text.slice(match.start, match.end);
  // "Literally" can go. A noun or a verb leaves a hole only the creator can fill.
  const unknown = /ly$/.test(form) ? null : match.size > 1 ? OWN_WORDS : ANOTHER_WORD;
  return swap(avoidLook(term), match.start, match.end, to === undefined ? unknown : to && likeCase(original, to), { wordOnly: true });
}

/* ---------------------------- Putting it together ---------------------- */

/** The creator's own banned word somewhere in the next `size` words. */
function bannedIn(reading: Reading, avoided: Node<AvoidedForm> | null, at: number, size: number): Match<AvoidedForm> | undefined {
  if (!avoided) return undefined;
  for (let i = at; i < at + size; i++) {
    const match = matchesAt(reading, avoided, i, TIGHT)[0];
    if (match) return match;
  }
  return undefined;
}

function tellAt(reading: Reading, avoided: Node<AvoidedForm> | null, at: number): { tell: Tell; size: number } | null {
  const candidates = matchesAt(reading, LIST, at, TIGHT).concat(
    matchesAt(reading, LIST, at, LOOSE).filter(({ leaf }) => leaf.tell.id === "assistant-chatter"),
  );
  const listed = candidates.find(({ leaf, start, end }) => !isHonest(reading, leaf.tell, start, end));
  if (listed) {
    const tell = listedTell(reading, listed);
    const banned = bannedIn(reading, avoided, at, listed.size);
    // "A game-changer" has a better repair than "game-changer" alone, so keep its words and give the creator's reason.
    return { tell: banned ? { ...tell, ...avoidLook(banned.leaf.term) } : tell, size: listed.size };
  }
  const banned = bannedIn(reading, avoided, at, 1);
  // A word they added by hand is out even where the shared list would let it pass.
  if (!banned || (banned.leaf.term.source !== "creator" && candidates.length > 0)) return null;
  return { tell: avoidedTell(reading, banned, at), size: banned.size };
}

export function matchWords(reading: Reading, voice: VoiceProfile | undefined): Tell[] {
  const { words } = reading;
  const avoided = growAvoidTree(voice);
  const found: Tell[] = [];

  let at = 0;
  while (at < words.length) {
    const match = tellAt(reading, avoided, at);
    if (!match || isTalkedAbout(reading, match.tell.start, match.tell.end) || isName(reading, match.tell.start, match.tell.end)) {
      at++;
      continue;
    }
    const { tell, size } = match;
    found.push({ ...tell, edits: tell.edits.map((edit) => ({ ...edit, text: allowed(edit.text || null, avoided) ?? "" })) });
    at += size;
  }
  return found;
}
