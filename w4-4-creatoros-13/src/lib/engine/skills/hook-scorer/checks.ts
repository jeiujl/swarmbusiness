import { readPhrase } from "../../brief";
import { HOOK_RUBRIC, type HookFormulaId } from "../../rubrics";
import { average, countWords, fold } from "../../text";
import type { TellFlag, VoiceHabit, VoiceProfile } from "../../types";
import { findTells } from "../humanizer";
import { classify, isInPieces } from "./classify";
import { countsIn, isAnnouncement, isGreeting, isHollowQuestion, quote, quoteAll, type HookLine } from "./read";
import { ATTRIBUTION, CONDITION, CONTRAST, COST, DOUBT, GAIN, GROUPS, HINT, SLOGAN, TEASE, VERDICT, WRITTEN_OFF } from "./words";

export type HookCheckId = (typeof HOOK_RUBRIC)[number]["checks"][number]["id"];

export interface Finding {
  points: number;
  note: string;
}

export interface Evidence {
  line: HookLine;
  formula: HookFormulaId;
  voice: VoiceProfile | undefined;
  /** Machine tells, looked up once for the two checks that need them. */
  tells: readonly TellFlag[];
}

const give = (points: number, note: string): Finding => ({ points, note });

/** Under three words there is no line yet, only a word. */
const MIN_WORDS = 3;
/** Four seconds at 160 words a minute. */
export const IDEAL_WORDS = 11;
const LONGEST_WORDS = 15;

function match(pattern: RegExp, text: string): string | null {
  return pattern.exec(text)?.[0]?.trim() ?? null;
}

/* ---------------------------- Curiosity -------------------------------- */

function repeats(text: string): string | null {
  return match(/\bthe same [\p{L}'-]+(?: [\w'-]+ times)?|\b(?:one of them|it|this) (?:\w+ )?(?:\d+|\w+) times\b/iu, text);
}

/** "Is oat milk bad for you?" is fair. "Is oat milk really worse than Coke?" is worth staying for. */
function isMildQuestion(text: string, evidence: Evidence): boolean {
  return /^(?:(?:so|okay|ok|and|but)[,.]? )*(?:is|are|do|does|can|will|should|has|have)\b/i.test(text) && tension(evidence).points === 0;
}

function openLoop(evidence: Evidence): Finding {
  const { line, formula } = evidence;
  const { bare } = line;
  const sentences = line.sentences.filter((sentence) => !sentence.unfinished);
  if (isGreeting(line)) return give(0, `${quote(bare, 5)} is a hello. Nothing has been asked yet.`);
  if (isAnnouncement(line)) return give(0, `${quote(bare, 7)} says what the video is about instead of starting it.`);
  if (sentences.length === 0) return give(0, `${line.gaps[0] ?? "The gap"} is where the pull should be. Fill it in first.`);

  const asked = sentences.findIndex((sentence) => sentence.question);

  if (asked !== -1) {
    const question = sentences[asked]!;
    if (isHollowQuestion(question)) return give(4, `${quote(question.text)} is a warm-up. Nobody needs it answered.`);
    if (/^(?:yes|no|nope|yep|it's|it is|because|the answer)\b/i.test(sentences[asked + 1]?.text ?? "")) {
      return give(3, `${quote(question.text)} gets its answer in the next breath.`);
    }
    if (isMildQuestion(question.text, evidence)) return give(7, `${quote(question.text)} is a fair question, but some will think they know the answer.`);
    return give(10, `${quote(question.text)} is a question they'll want settled.`);
  }
  if (SLOGAN.test(bare)) return give(0, `${quote(bare)} is a line from an advert. Nobody waits to hear how it ends.`);
  if (line.things.length + line.kinds.length === 0 && line.vague.length > 1) return give(0, `${quote(bare)} is a slogan. There's nothing in it to wonder about.`);
  if (/^(?:how|why|what)\b/i.test(bare)) return give(4, `${quote(bare)} says what they'll learn. That's a promise, not a question.`);
  if (TEASE.test(bare)) return give(4, `${quote(match(TEASE, bare)!)} teases without saying anything they could wonder about.`);

  const checked = sentences.find((sentence) => sentence.tested);
  const claimed = sentences.find((sentence) => sentence.attributed);
  if (claimed && checked) return give(10, "It puts up a promise, says it was tested, and stops there.");
  if (claimed) return give(10, `${quote(match(ATTRIBUTION, claimed.text)!)} makes them wait to hear whether it's true.`);

  if (isInPieces(line)) return give(7, `${quote(bare)} is a picture with no explanation.`);
  const reasons: Partial<Record<HookFormulaId, string>> = {
    contrarian: `${quote(bare)} goes against what people think, so they want the reason.`,
    "claim-on-trial": checked ? "It puts up a promise, says it was tested, and stops there." : undefined,
    "number-result": `${quote(sentences.at(-1)?.text ?? bare)} makes them ask how that happened.`,
    "story-drop": `${quote(bare)} starts a story and leaves out how it ended.`,
    "costly-mistake": /\b(?:this|that|these|one) /i.test(bare) ? `${quote(bare)} names the damage before the cause.` : undefined,
  };
  const reason = reasons[formula];
  if (reason && !/\b(?:never going back|changed my)\b/i.test(bare)) return give(10, reason);
  if (formula === "command") return give(7, `${quote(bare)} makes them ask why.`);
  if (formula === "callout" || formula === "costly-mistake") return give(7, `${quote(bare)} leaves them wondering whether it's about them.`);
  if (formula === "list") return give(4, `${quote(bare)} promises a list, and a list isn't a question.`);
  if (formula === "secret" && line.words >= MIN_WORDS) return give(4, `${quote(bare)} is a promise, not a question.`);
  return give(0, `${quote(bare)} is finished. There's nothing left to find out.`);
}

function tension({ line, formula }: Evidence): Finding {
  const { bare, sentences } = line;
  if (sentences.some((item) => item.attributed) && sentences.length > 1) {
    return give(8, "What was promised on one side, what happened on the other.");
  }
  if (formula === "claim-on-trial" && sentences.some((item) => item.tested)) {
    return give(8, "The promise on one side, the test on the other.");
  }
  const counted = countsIn(line).filter((count) => count.source === "counted");
  if (counted.length > 1) return give(8, `${quote(counted[0]!.text)} against ${quote(counted[1]!.text)}: the two don't sit well together.`);
  if (formula === "contrarian") return give(8, `${quote(bare)} pushes against what most people do.`);
  const again = repeats(bare);
  if (again) return give(8, `${quote(again)} is once too often, and they can feel it.`);
  const contrast = match(CONTRAST, bare);
  if (contrast) return give(8, `${quote(contrast)} sets one half against the other.`);
  const doubt = match(DOUBT, bare) ?? (sentences.some((item) => item.attributed) ? "says" : null);
  if (doubt) return give(5, `${quote(doubt)} lets a doubt in, but the other side is still missing.`);
  if (counted.length > 0 && COST.test(bare)) return give(5, `${quote(counted[0]!.text)} is bigger or smaller than they'd expect.`);
  return give(0, "Everything in it points the same way.");
}

function holdsBack(evidence: Evidence): Finding {
  const { line } = evidence;
  const verdict = line.sentences.filter((item) => !item.question && !item.attributed).map((item) => match(VERDICT, item.text)).find(Boolean);
  if (verdict) return give(0, `${quote(verdict)} gives the verdict away in the first second.`);
  if (openLoop(evidence).points < 5) return give(0, "There's no result to look forward to.");
  const finding = line.sentences.findLast((item) => !item.question && !item.attributed && countsIn({ ...line, sentences: [item] }).length > 0);
  const shown = finding ?? line.sentences.find((item) => item.question && repeats(item.text));
  if (shown) return give(3, `${quote(shown.text)} shows what happened and keeps back what you make of it.`);
  const advice = evidence.formula === "callout" ? /, (?!(?:you|your|the|a|an|this|that|it|here)\b)(.+)$/i.exec(line.bare)?.[1] : undefined;
  if (advice && readPhrase(advice).shape === "order") return give(3, `${quote(advice)} is already the advice.`);
  return give(7, "How it turns out isn't in there, so there's a reason to stay.");
}

/* ---------------------------- Specificity ------------------------------ */

function number({ line }: Evidence): Finding {
  const counts = countsIn(line);
  const best = counts.find((count) => count.source === "counted");
  if (best) return give(7, `${quote(best.text)} is something somebody counted.`);
  const listed = counts.find((count) => count.source === "listed");
  if (listed) return give(3, `${quote(listed.text)} counts the list. It doesn't prove anything.`);
  if (counts[0]) return give(0, `${quote(counts[0].text)} is the advert's number, not yours.`);
  const gap = line.gaps.find((token) => /number|how (?:many|long|much)|count|price|cost/i.test(token));
  return give(0, gap ? `${gap} is still a gap, and a gap scores nothing.` : "There's no number in it.");
}

function namedThing({ line }: Evidence): Finding {
  const { things, kinds, gaps, vague } = line;
  if (things.length > 0) return give(8, `${quoteAll(things, 2)} ${things.length > 1 ? "are" : "is"} easy to picture.`);
  if (kinds.length > 0) return give(3, `${quote(kinds[0]!)} could be any one of a thousand.`);
  if (gaps.length > 0) return give(0, `${gaps[0]} is still a gap, so nobody knows what this is about.`);
  if (vague.length > 0) return give(0, `${quote(vague[0]!)} isn't a thing anyone can picture.`);
  return give(0, "It never says what it's about.");
}

function concrete({ line }: Evidence): Finding {
  const { things, kinds, vague } = line;
  const start = things.length > 0 ? 5 : kinds.length > 0 ? 3 : 0;
  const points = Math.max(0, start - 2 * vague.length);
  if (vague.length > 0) return give(points, `${quoteAll(vague)} ${vague.length > 1 ? "don't" : "doesn't"} put a picture in anyone's head.`);
  if (things.length > 0) return give(points, `No vague words around ${quote(things[0]!)}.`);
  return give(points, points > 0 ? "Nothing vague in it, and nothing you can see either." : "There's nothing in it you can see.");
}

/* ---------------------------- Stakes ----------------------------------- */

function forWhom({ line, voice }: Evidence): Finding {
  const { bare } = line;
  const audience = voice?.niche.audienceEvidence;
  const own = audience && fold(bare).includes(fold(audience)) ? audience : null;
  const group = own ?? match(GROUPS, bare) ?? (/^(?:(?:okay|ok|so|listen|and|but)[,.]? )*(?:if|when|before)\b/i.test(bare) ? match(CONDITION, bare) : null);
  if (group) return give(8, `${quote(group)} tells the right people it's about them.`);
  const you = match(/\b(?:you|your|yours|you're|you've)\b/i, bare);
  if (you) return give(5, `${quote(you)} talks to the viewer, but it could be any viewer.`);
  return give(0, "There's nobody in it for the viewer to recognise.");
}

function consequence({ line }: Evidence): Finding {
  const bare = line.bare.replace(WRITTEN_OFF, "").replace(TEASE, "");
  const forViewer = /\b(?:you|your|followers|clients?|customers?)\b/i.test(bare);
  const cost = match(COST, bare);
  if (cost) return give(12, `${quote(cost)} is something they'd pay to avoid.`);
  const gain = match(GAIN, bare);
  if (gain) return give(12, `${quote(gain)} is something they'd like to have.`);
  const again = repeats(bare);
  if (again) {
    return forViewer
      ? give(12, `${quote(again)} is an embarrassment they can feel.`)
      : give(6, `${quote(again)} hints at a waste, but not whose.`);
  }
  const hint = match(HINT, bare);
  if (hint) return give(6, `${quote(hint)} hints at what's in it for them. They have to work out the rest.`);
  return give(0, "It doesn't say what they'd win or lose.");
}

/* ---------------------------- Clarity ---------------------------------- */

function short({ line }: Evidence): Finding {
  const { words, seconds } = line;
  if (line.realWords < MIN_WORDS) return give(0, "That's a word, not a line yet.");
  if (words <= IDEAL_WORDS) return give(8, `${words} words, about ${seconds} seconds.`);
  if (words <= LONGEST_WORDS) return give(4, `${words} words take ${seconds} seconds. ${IDEAL_WORDS} or fewer lands faster.`);
  return give(0, `${words} words take ${seconds} seconds. That's two hooks' worth.`);
}

function ideasIn({ sentences, bare }: HookLine): string[] {
  const questions = sentences.filter((item) => item.question);
  if (questions.length > 1) return questions.map((item) => item.text);
  const full = sentences.filter((item) => countWords(item.text) > 3);
  if (full.length > 3) return full.map((item) => item.text);
  const joined = bare.split(/(?:, | and | then )(?=(?:[\p{L}']+s|i|you|we|it|they)\b)/iu);
  return joined.length > 3 || countWords(bare) > 28 ? joined : [];
}

function oneIdea({ line }: Evidence): Finding {
  if (line.realWords < MIN_WORDS || isGreeting(line)) return give(0, "There's no idea in it yet.");
  const ideas = ideasIn(line);
  if (ideas.length > 1) return give(0, `${quote(ideas[0]!, 5)} and ${quote(ideas[1]!, 5)} are two different hooks. Keep one.`);
  return give(6, "One idea, start to finish.");
}

const BOOKISH = /\b(?:utili[sz]e|optimi[sz]e|leverage|implement|methodology|framework|paradigm|facilitate|comprehensive|strategic|sustainable|monetization|monetisation|synergy|deliverables|stakeholders|holistic|scalable|ecosystem|solution-oriented)\b/i;

function plain({ line, tells }: Evidence): Finding {
  const { bare } = line;
  if (line.realWords < MIN_WORDS) return give(0, "There's nothing to say out loud yet.");
  const tell = tells.find((flag) => flag.severity === "strong")?.text ?? match(BOOKISH, bare);
  if (tell) return give(0, `${quote(tell)} is a word people read, not one they say.`);
  const shouted = bare.match(/\b\p{Lu}{4,}\b/gu) ?? [];
  if (shouted[0]) return give(3, `${quote(shouted[0])} is shouting. Said normally, it lands better.`);
  const long = bare.match(/\b[\p{L}]{13,}\b/gu) ?? [];
  if (long[0]) return give(3, `${quote(long[0])} is a mouthful.`);
  return give(6, "Everyday words. A twelve-year-old could repeat it.");
}

/* ---------------------------- Voice ------------------------------------ */

const NO_PROFILE = "There's no voice to compare with, so this scores plain speech.";

/** Does the line make a move the creator makes, without using a set phrase? */
function habitIn({ line, formula }: Evidence, habits: readonly VoiceHabit[]): VoiceHabit | null {
  const last = line.sentences.at(-1);
  const before = line.sentences.at(-2);
  const echoes =
    !!last && !!before && countWords(last.text) <= 3 && fold(last.text).split(" ").some((word) => word.length > 2 && fold(before.text).split(" ").includes(word));
  const landsShort = !!last && !!before && countWords(last.text) <= 8;
  const asks = line.sentences.some((item) => item.question);
  const signs: readonly (readonly [VoiceHabit["id"], boolean])[] = [
    ["either-or", asks],
    ["question", asks],
    ["comparison", /\blike (?:it|a|an|the|they)\b/i.test(line.bare)],
    ["confession", line.sentences.some((item) => item.tested) && COST.test(line.bare)],
    ["command", formula === "command"],
    ["echo", echoes || landsShort],
  ];
  const shown = signs.find(([id, present]) => present && habits.some((habit) => habit.id === id));
  return habits.find((habit) => habit.id === shown?.[0]) ?? null;
}

function phrase(evidence: Evidence): Finding {
  const { line, voice } = evidence;
  if (line.realWords < MIN_WORDS) return give(0, "There isn't enough here to sound like anyone.");
  if (isGreeting(line)) return give(0, "Half the videos on the feed start with these words.");
  if (!voice || voice.phrases.length === 0) {
    const hollow = line.sentences.some(isHollowQuestion);
    const talks = !hollow && /\b(?:i|i'm|i've|we|you'll|don't|didn't|can't|isn't|my|okay|so|here's|that's|it's)\b|\?/i.test(line.bare);
    const why = voice ? "There's no set phrase in the profile yet, so this scores plain speech." : NO_PROFILE;
    return talks ? give(5, `${why} It sounds like somebody talking.`) : give(0, `${why} It reads like an advert.`);
  }
  const said = ` ${fold(line.bare)} `;
  const used = voice.phrases.find((item) => said.includes(` ${fold(item.text)} `));
  if (used) return give(5, `${quote(used.text)} is one of your own phrases.`);
  const habit = habitIn(evidence, voice.habits);
  if (habit) return give(3, `It isn't a set phrase, but it's a move you make: ${quote(habit.example)}.`);
  const opener = voice.phrases.find((item) => item.role === "opener") ?? voice.phrases[0]!;
  return give(0, `None of your phrases are in it. ${quote(opener.text)} is yours.`);
}

function rhythm({ line, voice }: Evidence): Finding {
  if (line.realWords < MIN_WORDS) return give(0, "One word has no rhythm.");
  const lengths = line.sentences.map((item) => countWords(item.text));
  const longest = Math.max(0, ...lengths);
  if (!voice || voice.sources.sentences < 5) {
    return longest <= 14 ? give(5, `Its longest sentence is ${longest} words. You could say it in one breath.`) : give(2, `${longest} words in one go is a lot of breath.`);
  }
  const usual = voice.rhythm.avgWords;
  const gap = Math.min(...[average(lengths), longest].map((length) => Math.abs(length - usual)));
  const said = `Your sentences average ${Math.round(usual)} words`;
  if (gap <= 5) return give(5, `${said}, and this one sits close to that.`);
  return give(gap <= 9 ? 2 : 0, `${said}. The longest one here is ${longest}.`);
}

function avoid({ line, voice, tells }: Evidence): Finding {
  if (line.realWords < MIN_WORDS) return give(0, "Nothing to check yet.");
  const said = ` ${fold(line.bare)} `;
  const banned = voice?.avoid.find((item) => said.includes(` ${fold(item.term)} `));
  if (banned) return give(0, `${quote(banned.term)} is on your avoid list.`);
  const [tell] = tells;
  if (tell) return give(0, `${quote(tell.text)} sounds like a machine wrote it.`);
  return give(5, voice ? "Nothing from your avoid list." : "There's no avoid list to check, and no stock phrases in it.");
}

/* ---------------------------- All fourteen ----------------------------- */

export const CHECKS: Record<HookCheckId, (evidence: Evidence) => Finding> = {
  "open-loop": openLoop,
  tension,
  "holds-back": holdsBack,
  number,
  "named-thing": namedThing,
  concrete,
  "for-whom": forWhom,
  consequence,
  short,
  "one-idea": oneIdea,
  plain,
  phrase,
  rhythm,
  avoid,
};

export function evidenceFor(line: HookLine, voice?: VoiceProfile): Evidence {
  return { line, formula: classify(line), voice, tells: line.realWords < MIN_WORDS ? [] : findTells(line.bare, voice) };
}
