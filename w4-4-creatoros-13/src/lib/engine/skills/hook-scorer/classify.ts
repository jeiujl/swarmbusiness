import { isVerb } from "../../brief/verbs";
import type { HookFormulaId } from "../../rubrics";
import { countWords } from "../../text";
import { countsIn, isGreeting, type HookLine, type HookSentence } from "./read";
import { CONDITION, COST, GROUPS, TEASE, WRITTEN_OFF } from "./words";

const EVERYONE_SAYS = /\b(?:everyone|everybody|people|they|most \w+|the internet) (?:all |always |will )?(?:says?|thinks?|believes?|tells? you|tell you|assumes?)\b/i;
const NOT_NEEDED = /\b(?:do not|don't|doesn't|does not|never) (?:need|have to|deserve|work)\b/i;
const MISTAKE = /\b(?:mistakes?|cost(?:s|ing)? (?:me|you|us)|losing (?:me|you)|ruin(?:s|ing)?|killing|wasting|wrong)\b/i;
const PROMISE = /\b(?:will|can|could|is about to|is going to|gonna) \p{L}+/iu;
const LIST_OPENING =
  /^(?:(?:these|the|my|our|here are|top)\s)*(?!one\b)(?:\d+|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve) (?:[\p{L}'-]+ ){0,3}?[\p{L}'-]+s\b/iu;
/** "Two weeks later" and "41 tools tested" count what happened, not what's coming. */
const COUNTS_THE_PAST = /\b(?:(?:minutes|hours|days|weeks|months|years) (?:from|later|ago|in)|were|was|of them|tested|tried|reviewed|used|made)\b/i;

function isList(said: string): boolean {
  return LIST_OPENING.test(said) && !COUNTS_THE_PAST.test(said);
}

const THROAT_CLEARING = /^(?:listen|right|okay|ok|hello|hi|hey|look|morning|can we talk)\b/i;

/** The sentence that does the work. "Listen up team." and "Okay." only clear the throat. */
function leadOf(line: HookLine): HookSentence | undefined {
  const working = line.sentences.filter(({ text }) => countWords(text) > 2);
  return working.find(({ text }) => !(THROAT_CLEARING.test(text) && (countWords(text) < 5 || /^can we talk/i.test(text)))) ?? working[0] ?? line.sentences[0];
}

function withoutLeadIn(text: string): string {
  return text.replace(/^(?:okay|ok|so|and|but|listen|look|right|well|honestly)[,.]? /i, "").replace(/^so,? /i, "");
}

/** "the client opens the email": somebody doing something, right now. */
function isScene({ phrase, whole }: HookSentence): boolean {
  const { clause } = phrase;
  if (!clause || /\b(?:you|your)\b/i.test(whole)) return false;
  const person = /\b(?:client|customer|friend|boss|mum|mom|dad|husband|wife|son|daughter|kid|guy|woman|man|patient|student|teacher|she|he)\b/i;
  return person.test(clause.subject) && !phrase.firstPerson;
}

/** "Potatoes. In a bag. On a balcony." */
export function isInPieces({ sentences, things }: HookLine): boolean {
  return things.length > 0 && sentences.length > 1 && sentences.every(({ text, phrase }) => countWords(text) <= 4 && !phrase.clause);
}

function didSomething({ phrase, tested }: HookSentence): boolean {
  const { clause, firstPerson } = phrase;
  if (tested) return true;
  return firstPerson && !!clause && (isVerb(clause.verb, "past") || (clause.verb === "have" && isVerb(clause.rest.split(" ")[0] ?? "", "participle")) || /^been\b/.test(clause.rest));
}

/** The opening move, from the words alone. The first rule that fits wins, so the order matters. */
export function classify(line: HookLine): HookFormulaId {
  const lead = leadOf(line);
  if (!lead) return "claim-on-trial";
  const said = withoutLeadIn(lead.whole);
  const somebodyChecked = line.sentences.some(didSomething);
  const counted = countsIn(line).some((count) => count.source === "counted");

  if (isGreeting(line)) return "callout";
  if (/^how (?:i|we|to|you)\b/i.test(said) && !lead.question) return "secret";
  if (WRITTEN_OFF.test(said) && !lead.attributed) return "contrarian";
  if (TEASE.test(line.bare) && !lead.question) return isList(said) ? "list" : "secret";
  if (/^if you(?:'re|'ve)? /i.test(said) && /,/.test(said)) return "callout";
  if (lead.question) return "direct-question";
  if (EVERYONE_SAYS.test(said) && !somebodyChecked) return "contrarian";
  if (lead.attributed || (somebodyChecked && line.sentences.some((item) => item.attributed))) return "claim-on-trial";
  if (CONDITION.test(said) && /^(?:if|when|before)\b/i.test(said)) return "callout";
  if (NOT_NEEDED.test(said)) return "contrarian";
  if (isList(said) && !lead.tested && !COUNTS_THE_PAST.test(line.bare)) return "list";
  if (lead.phrase.shape === "order") return "command";
  if (somebodyChecked && !didSomething(lead) && !counted) return "claim-on-trial";
  if (MISTAKE.test(line.bare) && !counted) return "costly-mistake";
  if (COST.test(said) && /\byou\b|\byour\b|\bme\b/i.test(said) && !somebodyChecked) return "costly-mistake";
  if (counted) return "number-result";
  if (isInPieces(line)) return "story-drop";
  if (didSomething(lead) || isScene(lead)) return "story-drop";
  if (GROUPS.test(said) && /^(?:to|for|dear|attention|calling)\b/i.test(said)) return "callout";
  if (PROMISE.test(said) || /^this\b/i.test(said)) return "secret";
  return "claim-on-trial";
}
