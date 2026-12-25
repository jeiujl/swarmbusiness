import { nameIt, thisOne } from "../../brief";
import { gist, labelFor, sharesGist } from "../../brief/material";
import { capitalize, countWords, sentences, stop } from "../../text";
import { pickHashtags } from "../reel-scriptwriter/caption";
import { askLines, someoneFrom } from "../reel-scriptwriter/lines";
import { isStart } from "./arrange";
import { questionOf } from "./cover";
import { bare, byTake, fitBody, fitsHeadline, hasGap, MAX_BODY_WORDS, subjectOf, type Deck, type Draft } from "./deck";
import { adviceLines, findingsOf, isMethod, riskOf, storyOf, verdictSlide } from "./points";

/** The last two slides and the caption: the whole thing in one place, then one ask. */

const MAX_LINES = 5;

function recapLines(deck: Deck, middle: readonly Draft[]): string[] {
  const shown = middle.flatMap((draft) => draft.keep ?? []);
  // The verdict and the advice belong in the summary even when they didn't get a slide of their own.
  const verdict = middle.some((draft) => draft.about === "verdict") ? [] : (verdictSlide(deck)?.keep ?? []);
  const advice = middle.some((draft) => draft.about === "step") ? [] : adviceLines(deck);
  const all = [...verdict, ...shown, ...advice];
  const sorted = isMethod(deck) ? [...all.filter(isStart), ...all.filter((line) => !isStart(line))] : all;
  const lines: string[] = [];
  for (const line of sorted.map((text) => capitalize(bare(text)))) {
    const words = countWords([...lines, line].join(" "));
    if (lines.length < MAX_LINES && words <= MAX_BODY_WORDS && !lines.includes(line)) lines.push(line);
  }
  return lines;
}

/** The slide people screenshot. It has to work for somebody who never saw the others. */
export function recapSlide(deck: Deck, middle: readonly Draft[]): Draft | null {
  const lines = recapLines(deck, middle);
  if (lines.length < 2) return null;
  const subject = subjectOf(deck.m);
  const isWholeJob = isMethod(deck) && lines.length > 2;
  const ways = subject
    ? [isWholeJob ? `${subject}, start to finish` : `${subject}: the short version`, `${subject}, on one slide`, `${subject}: the checklist`]
    : ["The short version", "All of it, on one slide", "The checklist"];
  const headline = byTake(ways, deck.take);
  return { about: "recap", role: "recap", headline: fitsHeadline(headline) ? headline : "The short version", body: lines.join("\n") };
}

/** Somebody who spells everything out asks in whole sentences too. */
function formalAsk({ m, take }: Deck): { headline: string; body: string } {
  const someone = someoneFrom(m.voice.niche.audience) ?? "someone who would find it useful";
  return byTake(
    [
      { headline: "Please do send this on", body: `You may know ${someone}.` },
      { headline: "Please do keep this", body: "Then it is there the next time you need it." },
      { headline: "Please do share this", body: `It may be useful to ${someone}.` },
    ],
    take,
  );
}

/** The same ask on the last slide and under it. "Tells you you can" is a stutter when it's read. */
const askFor = (deck: Deck) => askLines(deck)[0]!.replace(/\btells you you\b/, "says you");

export function askSlide(deck: Deck): Draft {
  const { speaker } = deck.m;
  const slide = (headline: string, body: string): Draft => ({ about: "ask", role: "cta", headline: bare(headline), body: fitBody(body) });
  if (!speaker.ask && speaker.formal) {
    const { headline, body } = formalAsk(deck);
    return slide(headline, [body, speaker.signOff && stop(speaker.signOff.text)].filter(Boolean).join(" "));
  }
  const line = bare(sentences(askFor(deck))[0]!.text);
  // "Send this to a beginner" has already said who it's for.
  const callout = speaker.callout && !/^(?:send|share)\b/i.test(line) ? `Especially ${speaker.callout}.` : "";
  if (fitsHeadline(line)) return slide(line, speaker.signOff ? stop(speaker.signOff.text) : callout);
  const [, verb = "", rest = ""] = /^((?:save|send|share|keep) this) (.+)$/i.exec(line) ?? [];
  if (verb) return slide(verb, deck.m.say(rest));
  const [, when = "", what = ""] = /^(if [^,]+), (.+)$/i.exec(line) ?? [];
  return fitsHeadline(what) ? slide(capitalize(what), stop(when)) : slide("One question for you", stop(line));
}

/**
 * The first line says what it's about in the words people search for. Then
 * something that isn't on a slide, if there is anything, and the same ask.
 */
export function writeCaption(deck: Deck): string {
  const { m, take } = deck;
  const { topic, promise, speaker } = m;
  const [story, risk, findings] = [storyOf(deck), riskOf(deck), findingsOf(deck)];
  const isReadable = topic.shape !== "loose" && topic.shape !== "empty";
  const label = countWords(topic.text) <= 12 && isReadable ? topic.text : labelFor(m);
  const about = questionOf(m) ?? (label && stop(capitalize(label)));
  const named = story && m.name ? nameIt(story, label ?? thisOne(m.name)) : story;
  const isNamed = !!named && !!label && sharesGist(labelFor(m) ?? label, gist(named));
  const result = findings.length > 0 ? (m.found.sentences.length > 0 ? m.found.sentences.map((line) => stop(capitalize(line))) : findings).join(" ") : null;
  const isPronoun = /^(?:it|they|this|that)\b/i.test(promise ?? "");
  const belief = promise && !m.isProduct && !isPronoun ? `${speaker.formal ? "Many people believe that" : "Everyone says"} ${promise}.` : null;

  const ways = story
    ? [[!isNamed && about, named, result], [about, story, result], [!isNamed && about, risk, named, result]]
    : [[about, belief, result, risk], [about, result, risk], [about, risk, result]];
  const lines = byTake(ways, take).filter((line): line is string => !!line);
  if (lines.length === 0) lines.push("[what this is about, in the words people search for]");
  if (risk && !lines.some((line) => sharesGist(risk, gist(line)))) lines.push(risk);
  if (lines.length === 1 && !hasGap(lines[0]!)) lines.push("[one thing the slides don't say]");
  return [lines.map(m.say).join(" "), m.say(askFor(deck)), pickHashtags(m).join(" ")].filter(Boolean).join("\n\n");
}
