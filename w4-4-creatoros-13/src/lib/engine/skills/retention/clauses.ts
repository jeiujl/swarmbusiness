import { readShape } from "../../brief/shape";
import { isVerb } from "../../brief/verbs";
import {
  ANNOUNCEMENTS,
  ASKS,
  GOODBYES,
  GREETINGS,
  LEAD_FILLERS,
  NAME_INTRO,
  NAME_IS_CAPITAL,
  REACTIONS,
  ROUNDABOUT,
  THROAT_CLEARING,
  type AskKind,
} from "../../lexicons/retention";
import { countWords, unstop } from "../../text";
import { bare, figuresOf, keysOf, lastWords } from "./script";

/** Part of a sentence and whatever joined it to the part before: ", and " + "I'll see you in the next one". */
export interface Clause {
  joint: string;
  text: string;
}

const JOINTS = /(?:[,;]| [\u2013\u2014-])? (?:and then|and so|and also|and|but then|but|so|because|then|plus|which|when) |[,;] ?| [\u2013\u2014-] /gi;
/** Without a comma, "and" only starts a new clause when one of these comes next. */
const STARTS_CLAUSE = /^(?:i|we|you|they|he|she|it|that|there|don't|make sure|see you|today|in this video|this video)(?:'\w+)?\b/i;

/** Takes a sentence apart without losing a character: the pieces put back together are the sentence. */
export function clausesOf(text: string): Clause[] {
  const out: Clause[] = [];
  let from = 0;
  let joint = "";
  for (const match of text.matchAll(JOINTS)) {
    if (match.index <= from) continue;
    const rest = text.slice(match.index + match[0].length);
    if (!/[,;\u2013\u2014-]/.test(match[0]) && !STARTS_CLAUSE.test(rest)) continue;
    // "1,000" isn't two clauses.
    if (match[0] === "," && /\d$/.test(text.slice(0, match.index)) && /^\d/.test(rest)) continue;
    out.push({ joint, text: text.slice(from, match.index) });
    joint = match[0];
    from = match.index + match[0].length;
  }
  return [...out, { joint, text: text.slice(from) }];
}

/** The first clause left standing loses whatever tied it to the one before, except a "but". */
export function joinClauses([first, ...rest]: readonly Clause[]): string {
  if (!first) return "";
  const lead = /\bbut\b/i.test(first.joint) ? "But " : "";
  return lead + first.text + rest.map(({ joint, text }) => joint + text).join("");
}

/** "The dog barks", "the bell rings and": a noun that could be a verb is one when nothing else is. */
function isNounThenVerb(said: string): boolean {
  const words = keysOf(said);
  if (!/^(?:the|my|your|our|his|her|their|this|that|these|those|every|some|most|half|both|somebody|everyone)$/.test(words[0] ?? "")) return false;
  return words.slice(2, 5).some((word) => /^(?:is|are|was|were|has|had|can|can't|will|won't|just|never|always|don't|doesn't|didn't)$/.test(word) || isVerb(word, "s") || isVerb(word, "past"));
}

/** True when these words are a sentence by themselves. */
export function standsAlone(text: string): boolean {
  const said = unstop(text).replace(/[!?]+["')]*$/, "");
  if (countWords(said) < 2) return false;
  if (isNounThenVerb(said)) return true;
  const { shape, clause } = readShape(said.charAt(0).toLowerCase() + said.slice(1));
  return shape === "statement" && (clause?.subject.split(" ").length ?? 99) <= 10;
}

/* ---------------------------- Warming up and leaving ------------------- */

export type ClauseRole = "greeting" | "throat" | "reaction" | "goodbye" | "ask" | "content";

/** True for the creator's own set phrases, which are never filler. */
export type IsOwnPhrase = (text: string) => boolean;

const CONNECTIVES = /^(?:(?:so|okay|ok|right|now|and|well|yeah|alright|anyway|basically) )+/;

const matchesAny = (patterns: readonly RegExp[], said: string) => patterns.some((pattern) => pattern.test(said));

/** Takes "So yeah, what I would say is that" off the front, as many times as it takes. */
export function withoutLead(text: string, isOwnPhrase: IsOwnPhrase): string {
  let rest = text;
  for (let turn = 0; turn < 6; turn++) {
    const found = LEAD_FILLERS.map((pattern) => pattern.exec(rest)).find((match) => match && match[0].length < rest.length);
    if (!found || isOwnPhrase(rest)) return rest;
    rest = rest.slice(found[0].length);
  }
  return rest;
}

export function askKind(text: string): AskKind | null {
  const said = bare(text);
  return ASKS.find(([, pattern]) => pattern.test(said))?.[0] ?? null;
}

const isNameIntro = (text: string, said: string) => NAME_INTRO.test(unstop(text)) && (NAME_IS_CAPITAL.test(text) || /^(?:and |so )*my name\b|\b(?:here|again)$/.test(said));

/** What a clause is doing there. Anything with a number in it is content, whatever it's dressed as. */
export function roleOf(text: string, isOwnPhrase: IsOwnPhrase): ClauseRole {
  const said = bare(withoutLead(text, isOwnPhrase));
  if (!said) return "throat";
  if (isOwnPhrase(text)) return "content";
  if (matchesAny(GOODBYES, said)) return "goodbye";
  if (askKind(text)) return "ask";
  if (figuresOf(text).length > 0) return "content";
  if (matchesAny(GREETINGS, said) || isNameIntro(text, said)) return "greeting";
  if (matchesAny(THROAT_CLEARING, said) || matchesAny(THROAT_CLEARING, said.replace(CONNECTIVES, ""))) return "throat";
  return matchesAny(REACTIONS, said) ? "reaction" : "content";
}

/* ---------------------------- "Today I want to talk about" ------------- */

export interface Announcement {
  /** "AI content planners", as typed. */
  topic: string;
  /** Anything said after the subject was named. */
  rest: string;
}

/** "So today I wanted to talk about something I've been thinking about, which is AI content planners." */
export function readAnnouncement(text: string): Announcement | null {
  const said = bare(text).replace(CONNECTIVES, "");
  const match = ANNOUNCEMENTS.map((pattern) => pattern.exec(said)).find(Boolean);
  if (!match) return null;
  const whole = lastWords(text, keysOf(match.at(-1)!).length);
  const named = ROUNDABOUT.exec(whole)?.[1] ?? whole;
  const [first, ...others] = clausesOf(named);
  const topic = first!.text.trim();
  if (!topic || /^(?:it|this|that|them|something|you|what|a few|some)$/i.test(topic)) return null;
  return { topic, rest: joinClauses(others) };
}
