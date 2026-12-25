import { ASK_GLUE, SELLING, STOCK_ASKS } from "../../lexicons/cta";
import { COMMON_WORDS, FUNCTION_WORDS } from "../../lexicons/words";
import { CTA_RUBRIC } from "../../rubrics";
import { average, countWords, findSlots, sentences, sum, wordSpans } from "../../text";
import type { Score, VoiceProfile } from "../../types";
import { toneOf } from "../../voice-kit";
import { quote, tally, type Grade } from "../bio-auditor/tally";
import { findTells } from "../humanizer";
import { bare, keysOf } from "../retention/script";

/* ---------------------------- What it picks up ------------------------- */

const stem = (key: string) => key.replace(/(?:'s|ing|ed|es|s)$/, "");

/** Words that could only have come from this piece of content. */
export const telling = (text: string) => keysOf(text).filter((key) => !FUNCTION_WORDS.has(key) && !ASK_GLUE.has(key));

/** The content, read once for all the asks that get compared with it. */
interface Source {
  /** Every word in order, with a space at both ends. */
  said: string;
  known: ReadonlySet<string>;
}

const readSource = (content: string): Source => ({ said: ` ${bare(content)} `, known: new Set(telling(content).map(stem)) });

/** The run of words the ask shares with the content that says the most, as the ask says it. */
function sharedRun(text: string, { said }: Source): string {
  const spans = wordSpans(text);
  const keys = spans.map((span) => bare(span.text));
  const isTelling = keys.map((key) => telling(key).length);
  let best = { from: 0, to: 0, weight: 0 };
  for (let from = 0; from < keys.length; from++) {
    let to = from;
    while (to < keys.length && said.includes(` ${keys.slice(from, to + 1).join(" ")} `)) to++;
    const weight = sum(isTelling.slice(from, to));
    if (weight > best.weight || (weight === best.weight && weight > 0 && to - from < best.to - best.from)) best = { from, to, weight };
  }
  return best.weight === 0 ? "" : text.slice(spans[best.from]!.start, spans[best.to - 1]!.end);
}

function picksUp(text: string, source: Source): Grade {
  const shared = [...new Set(telling(text).map(stem))].filter((key) => source.known.has(key));
  if (shared.length === 0) return { earned: 0, note: "Nothing in it comes from the content. It could end any video." };
  const run = quote(sharedRun(text, source) || shared[0]!);
  if (shared.length === 1) return { earned: 12, note: `Only ${run} comes from the content. One more word of yours would tie it down.` };
  return { earned: 20, note: `${run} comes straight out of what you just said.` };
}

/* ---------------------------- Tone --------------------------------------- */

const isStock = (text: string) => STOCK_ASKS.some((pattern) => pattern.test(bare(text)));

function noGearChange(text: string, { known }: Source): Grade {
  const selling = keysOf(text).find((key) => SELLING.has(key));
  if (selling) return { earned: 3, note: `${quote(selling)} is an advert talking. People hear the change and go.` };
  if (isStock(text)) return { earned: 5, note: "It stops being you and turns into an announcement." };
  if (!telling(text).some((key) => known.has(stem(key)))) return { earned: 8, note: "Not salesy, but it starts a new subject." };
  return { earned: 15, note: "Still the same person, still on the same subject." };
}

/* ---------------------------- Why they would --------------------------- */

const PURPOSE = /\b(?:so (?:you|the next one)|without|remember to)\b(?! save)/i;

function benefit(text: string, offer: string): Grade {
  if (findSlots(text).length > 0) return { earned: 0, note: `Fill in ${findSlots(text)[0]!.token} and this earns its points.` };
  if (offer && bare(text).includes(bare(offer))) return { earned: 15, note: `They get ${quote(offer)}, and it says so.` };
  if (/\bfor (?:more|updates|tips|content)\b/i.test(text)) return { earned: 3, note: "More of what? Say the thing itself." };
  if (PURPOSE.test(text)) return { earned: 15, note: "It says what having this does for them." };
  if (/\bbefore (?:you|they) (?!need\b)/i.test(text)) return { earned: 15, note: "It saves them from doing the thing you warned them about." };
  if (/\byou'll need to know\b|\byou will need to know\b/i.test(text)) return { earned: 12, note: "They'll know the answer when it matters. Close to saying what they get." };
  if (/\bsend\b/i.test(text)) return { earned: 10, note: "The gift is the reason, and the friend will know why they got it." };
  if (/\?/.test(text) || /\btell me\b.{8,}/i.test(text)) return { earned: 10, note: "Being asked something they can answer is reason enough. Replying when they do is worth more." };
  if (/\bthis\b.{12,}/i.test(text)) return { earned: 10, note: "\"This\" is what they get. It's clear, and naming it would be clearer." };
  if (/\bnext one\b/i.test(text)) return { earned: 8, note: "The next one is a reason. Saying what it is would be a better one." };
  return { earned: 0, note: "Nothing in it says what they'd get." };
}

const SOON = /\b(?:the next time|next time|the day|the night|before|when|tonight|tomorrow|this weekend|at (?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|\d)|for (?:sunday|monday|tuesday|wednesday|thursday|friday|saturday|bedtime))\b/i;

function moment(text: string): Grade {
  if (/\bfor later\b/i.test(text)) return { earned: 0, note: "\"Later\" never comes. Name the moment." };
  if (/\blast time\b/i.test(text)) return { earned: 5, note: "It points at a moment they remember. A moment that's coming would pull harder." };
  if (/\bbefore (?:you|they) need\b/i.test(text)) return { earned: 3, note: "When will that be? Name the moment." };
  const found = SOON.exec(text)?.[0];
  if (found) return { earned: 10, note: "They can picture exactly when they'll need it." };
  return { earned: 0, note: "It doesn't say when they'd need it." };
}

/* ---------------------------- How much it asks ------------------------- */

const ACTIONS: readonly (readonly [string, RegExp])[] = [
  ["like", /\b(?:like and|like,|a like|like button|double tap|and like|like this (?:video|reel|post))\b/i],
  ["save", /\b(?:save|bookmark)\b/i],
  ["share", /\b(?:share|send (?:this|it|them)|tag)\b/i],
  ["comment", /\b(?:tell me|let me know|comment|ask me|drop a)\b/i],
  ["follow", /\b(?:follow|subscribe)\b/i],
  ["tap", /\b(?:tap|click|hit) (?:the |my |that )?link\b|\blink in\b|\b(?:download|sign up|check out)\b/i],
  ["message", /\b(?:message me|dm me|dm|email me|call me|text me)\b/i],
];
const TYPED = new Set(["comment", "message"]);
const SLOW = /\b(?:sign up|register|fill (?:in|out)|log in|create an account|application|survey|book)\b/i;

/** What's inside a gap isn't an instruction to the viewer. */
const actionsIn = (text: string) => {
  const said = text.replace(/\[[^\]]*\]/g, " ");
  return ACTIONS.filter(([, pattern]) => pattern.test(said)).map(([name]) => name);
};

function oneAction(text: string): Grade {
  const actions = actionsIn(text);
  if (actions.length === 1) return { earned: 12, note: "One thing to do." };
  if (actions.length === 0) return { earned: 0, note: "It never says what to do." };
  if (actions.length === 2) return { earned: 4, note: `Two things to do, ${actions[0]} and ${actions[1]}. Most people do neither.` };
  return { earned: 0, note: `${actions.length} things to do in one breath.` };
}

function easy(text: string): Grade {
  const actions = actionsIn(text);
  if (actions.length === 0) return { earned: 0, note: "There's nothing to do yet, so nothing to time." };
  if (SLOW.test(text)) return { earned: 2, note: "That's a form or a login, not a tap." };
  if (actions.every((action) => TYPED.has(action))) return { earned: 5, note: "They have to type something, so it's a little more work than a tap." };
  return { earned: 8, note: "One tap." };
}

/* ---------------------------- Whose voice it is ------------------------ */

function soundsLike(text: string, voice: VoiceProfile): Grade {
  const avoided = voice.avoid.find(({ term }) => ` ${bare(text)} `.includes(` ${bare(term)} `));
  if (avoided) return { earned: 0, note: `${quote(avoided.term)} is on your avoid list.` };
  if (isStock(text)) return { earned: 3, note: "Everyone says it this way, so nobody sounds like themselves saying it." };
  if (voice.sources.words < 60) return { earned: 6, note: "There isn't enough of your voice yet to say. Two more transcripts would settle it." };

  const own = voice.phrases.find(({ text: phrase }) => ` ${bare(text)} `.includes(` ${bare(phrase)} `));
  const isFormal = toneOf(voice, "casual") < 35;
  const contractions = (text.match(/\p{L}['\u2019](?:s|re|ve|ll|d|m|t)\b/giu) ?? []).length;
  const fitsManner = isFormal ? contractions === 0 : true;
  const pace = average(sentences(text).map((item) => countWords(item.text)));
  const fitsPace = pace <= Math.max(16, voice.rhythm.avgWords * 2) && pace >= Math.min(3, voice.rhythm.avgWords / 3);
  const earned = 4 + (own ? 4 : 0) + (fitsManner ? 2 : 0) + (fitsPace ? 2 : 0);
  if (own) return { earned, note: `${quote(own.text)} is one of yours.` };
  if (!fitsManner) return { earned, note: "You spell your words out. This one doesn't." };
  return { earned, note: fitsPace ? "Your pace and your kind of words. One of your own phrases would settle it." : "Plain enough, though longer than you usually talk." };
}

function noTells(text: string, voice: VoiceProfile): Grade {
  if (isStock(text)) return { earned: 0, note: "It's a stock line. People stop hearing those." };
  const [tell] = findTells(text, voice);
  return tell ? { earned: 0, note: `${quote(tell.text)} sounds like a machine wrote it.` } : { earned: 8, note: "Nothing you've heard at the end of every other video." };
}

/** Scores asks against the content they have to grow out of. Reads the content once and remembers every answer. */
export function scorerFor(content: string, voice: VoiceProfile, offer = ""): (text: string) => Score {
  const source = readSource(content);
  const scored = new Map<string, Score>();
  return (text) => {
    const known = scored.get(text);
    if (known) return known;
    const score = tally(CTA_RUBRIC, {
      "continuity.picks-up": picksUp(text, source),
      "continuity.no-gear-change": noGearChange(text, source),
      "reason.benefit": benefit(text, offer),
      "reason.moment": moment(text),
      "single-ask.one-action": oneAction(text),
      "single-ask.easy": easy(text),
      "voice.sounds-like": soundsLike(text, voice),
      "voice.no-tells": noTells(text, voice),
    });
    scored.set(text, score);
    return score;
  };
}

/** Common words don't count as a picture, so a lead-in has to have something in it. */
export const isPlainLine = (text: string) => keysOf(text).every((key) => FUNCTION_WORDS.has(key) || COMMON_WORDS.has(key));
