import { asQuestion, isPluralName, readPhrase } from "../../brief";
import { readMaterial, type Material } from "../../brief/material";
import { openWith, type SetPhrase, type Speaker } from "../../brief/speaker";
import type { SeriesFormatId } from "../../rubrics";
import { capitalize, countWords, draftId, stop } from "../../text";
import type { CompetitorPost, SeriesIdea, VoiceProfile } from "../../types";
import { settingOf, type Setting } from "../reel-scriptwriter/setting";
import { episodeTitle, type Area } from "./episodes";
import { backing, isPlain, titleCase, type Signal, type SignalKind } from "./signals";

/** Turns one habit into a show: a name, a promise, a fixed shape, and a first set of episodes. */

export interface Plan {
  signal: Signal;
  format: SeriesFormatId;
  area: Area;
  voice: VoiceProfile;
  speaker: Speaker;
  /** Subjects for the episodes, in order. */
  picked: readonly string[];
  /** How many there were to pick from. */
  inSight: number;
  transcripts: number;
  posts: readonly CompetitorPost[];
  /** The idea that leads the report, which carries the remarks that are true of all of them. */
  leads: boolean;
}

/** The one niche where the thing on trial does the work, so the job is handed over rather than done. */
const isHandedOver = ({ label }: Area) => label === "AI tools";
/** Filmed somewhere lively, but nobody would call it a job from start to finish. */
const NOT_A_JOB = /\b(?:travel|van life|frugal|wine|perfume|personal style|thrifting|skincare|teeth)\b/;
const isHandsOn = ({ label }: Pick<Area, "label">) => !/^(?:talking|screen)$/.test(settingOf(label)) && !NOT_A_JOB.test(label);

/* ---------------------------- Name ------------------------------------- */

function plainName(kind: SignalKind, { label }: Area, { creator }: VoiceProfile): string {
  const subject = label && titleCase(label);
  const [first = "", ...rest] = creator.name.trim().split(/\s+/);
  const who = /^(?:dr|prof|mr|mrs|ms|mx)\.?$/i.test(first) && rest.length > 0 ? `${first} ${rest.at(-1)}` : first;
  switch (kind) {
    case "belief":
    case "plain-belief":
      return subject ? `${subject} Myths` : "What You've Been Told";
    case "asked":
    case "plain-ask":
      return who ? `Ask ${who}` : subject ? `${subject} Questions` : "You Asked";
    case "mistake":
    case "plain-snag":
      return subject ? `When ${subject} ${isPluralName(label) ? "Go" : "Goes"} Wrong` : "When It Goes Wrong";
    case "price":
      return "What It Really Costs";
    case "before-after":
      return "Before and After";
    case "checklist":
      return "Before You Start";
    default:
      if (!subject) return "Start to Finish";
      return isHandsOn({ label }) ? `${subject}, Start to Finish` : `${subject}, Up Close`;
  }
}

/* ---------------------------- Promise and shape ------------------------ */

function premiseFor({ signal, area, voice }: Plan): string {
  const about = area.label ? ` about ${area.label}` : "";
  const audience = voice.niche.audience ?? "beginners";
  const questions = `Real questions${about}, with the answer in the first sentence.`;
  const beliefs = `Things everyone has been told${about}, and whether they hold up.`;
  const finished: Partial<Record<Setting, string>> = {
    kitchen: "Each episode starts with whatever's in the kitchen and ends on the table.",
    bench: "Each episode starts with something worn out and ends with it finished.",
    moving: "Each episode takes one small piece of training and finishes it on camera.",
    garden: "Each episode takes one small job outside and finishes it on camera.",
  };
  const jobs =
    isHandsOn(area) || !area.label
      ? "Each episode is a single job from start to finish, with nothing skipped."
      : `Each episode takes an everyday part of ${area.label} and ends with something to try.`;
  const lines: Record<SignalKind, string> = {
    verdict: isHandedOver(area)
      ? "Each episode takes a promise an AI tool makes, tries it on something real, and gives it a verdict."
      : `Each episode takes something people say${about}, tries it, and gives it a verdict.`,
    method: jobs,
    landing: finished[settingOf(area.label)] ?? "Each episode takes one small thing and finishes it before the video ends.",
    reveal: "Each episode opens something up, shows what was inside, and puts it right.",
    callout: isHandedOver(area)
      ? `Everyday jobs for ${audience}, handed to an AI tool while you watch.`
      : `Small, ordinary things for ${audience}, each one shown on camera.`,
    asked: questions,
    mistake: "The mistakes worth making only once, and how to dodge them.",
    belief: beliefs,
    price: "What it really costs, added up on camera.",
    tally: isHandedOver(area) ? "A running log of every tool that gets a go, with one honest line each." : "A running log, one at a time, with one honest line each.",
    "before-after": "The same thing filmed at the start and at the end, from the same spot.",
    checklist: "What to look at, in what order, and what it tells you.",
    "plain-ask": questions,
    "plain-belief": beliefs,
    "plain-job": jobs,
    "plain-snag": "The small things that go wrong, and how to put each of them right.",
  };
  return lines[signal.kind];
}

/** A phrase that runs on into the rest of the sentence is written that way: "So what I do is\u2026" */
function cue(phrase: SetPhrase | null): string | undefined {
  return phrase ? `${phrase.text}${phrase.follows === "nothing" ? "" : "\u2026"}` : undefined;
}

/** A step said with the creator's own words for that moment, where they have some. */
const step = (phrase: string | undefined, what: string) => (phrase ? `"${phrase}": ${what}` : capitalize(what));

function recipeFor({ signal, speaker, area }: Pick<Plan, "signal" | "speaker" | "area">): string[] {
  const open = speaker.opener?.follows === "topic" ? undefined : cue(speaker.opener);
  const turn = cue(speaker.turn);
  const reveal = cue(speaker.reveal);
  const method = cue(speaker.method);
  const land = [...speaker.landings].sort((a, b) => countWords(b.text) - countWords(a.text))[0]?.text;
  const close = cue(speaker.ask ?? speaker.signOff);
  const end = close ? `"${close}", to send them off` : "What to try next";
  const setting = settingOf(area.label);
  const isMade = /^(?:kitchen|bench|garden)$/.test(setting) || !area.label;
  const finished = isMade ? "the finished thing, held up" : land ? "once it's done" : "how they'll know it's working";
  const shapes: Record<SignalKind, string[]> = {
    verdict: [step(open, "the claim, in their words"), "The test, on something real", step(turn, "what you didn't expect"), step(speaker.eitherOr?.text, "the verdict"), end],
    method: [step(open, "the thing you're about to change"), step(method, "the how, in order"), "The step people skip", step(land, finished), end],
    landing: [step(open, "what you've got to start with"), step(method, "the how, in order"), "The moment it comes together", step(land, finished), end],
    reveal: ["The thing, before you touch it", step(reveal, "what you find"), "What stays and what goes", step(land, "the same angle, finished"), end],
    callout: [step(speaker.callout ? `${capitalize(speaker.callout)}\u2026` : undefined, "so they know it's for them"), "The job, as it turns up on a normal day", step(method, "how you'd do it"), "What it saves them", end],
    asked: ["The question on screen, word for word", "The answer, in the first sentence", step(turn ?? method, "the reason, with something to look at"), end],
    mistake: ["What went wrong, up close", "Why it happens", step(method, "the fix, hands only"), "The rule, short enough to remember"],
    belief: [step(open, "what people are told, said straight"), "Where it comes from", step(turn, "what you've seen yourself"), step(method, "what to do instead"), end],
    price: ["The price, said out loud", "Where the money goes", step(isSum(signal) ? reveal : undefined, "the total"), "Whether it's worth it", end],
    tally: [step(open, "the number, big on screen"), "What it's meant to do", "What it did with one real job", "One honest line, then on to the next"],
    "before-after": ["The start, with the date on screen", "The change you make", "The same angle, later", step(turn, "what made the difference")],
    checklist: ["What you look at first", "What it tells you", "What you'd do about it", "When you'd walk away"],
    "plain-ask": ["The question on screen, word for word", "The answer, in the first sentence", "The reason, with something to look at", end],
    "plain-belief": ["What people are told, said straight", "Where it comes from", "What you've seen yourself", end],
    "plain-job": ["What you've got to start with", "The how, in order", "The step people skip", capitalize(finished), end],
    "plain-snag": ["What went wrong, up close", "Why it happens", "The fix, hands only", end],
  };
  return [...new Set(shapes[signal.kind])];
}

/** "Let's do the maths" and "I counted" are about adding up. "Twelve quid" is only a price. */
function isSum({ kind, title }: Signal): boolean {
  return kind === "price" && title !== null && !/\b(?:quid|pounds?|dollars?|euros?|tenner|fiver)\b|\d/i.test(title);
}

/* ---------------------------- First line ------------------------------- */

/** "The app that writes your invoices" to "this app says it writes your invoices". */
function asPitch(subject: string): string | null {
  const [, thing = "", does = ""] = /^(?:The|A|An) (.+?) that (.+)$/.exec(subject) ?? [];
  return thing ? `this ${thing} says it ${does}` : null;
}

/** The opener goes on the idea that leads. In front of every hook it would be an impression of them. */
function opened(line: string, m: Material, leads: boolean): string {
  const { opener, style } = m.speaker;
  const lowered = m.inside(line) + (/\?$/.exec(line)?.[0] ?? "");
  if (!leads) return m.say(line);
  if (!opener) return m.say(style === "run-on" ? `so ${lowered}` : line);
  return m.say(openWith(opener, opener.follows === "clause" ? lowered : line) ?? line);
}

/** Their own line, when it's short enough to open on. Nothing sounds more like them. */
function ownLine({ kind, quotes }: Signal): string | null {
  if (!/^(?:mistake|checklist|before-after)$/.test(kind)) return null;
  const first = quotes[0]!.text;
  return countWords(first) <= 14 ? stop(capitalize(first)) : null;
}

function claimHook({ signal, speaker, leads }: Plan, subject: string, m: Material): string {
  const pitch = asPitch(subject);
  if (pitch && signal.kind === "tally") return m.say(`Number [which one you're on]. ${capitalize(pitch)}`);
  if (pitch) return opened(pitch, m, leads);
  const claim = readPhrase(subject, { expect: "statement" });
  if (signal.kind === "verdict") return opened(`${subject}. ${speaker.eitherOr!.text}`, m, leads);
  if (claim.shape !== "statement") return m.say(subject);
  if (speaker.formal || speaker.style === "flowing") {
    return m.say(/widespread/i.test(signal.title ?? "") ? `There is ${signal.title!.toLowerCase()} that ${claim.text}` : `Many people believe that ${claim.text}`);
  }
  return opened(asQuestion(claim, "really") ?? `Who says ${claim.text}?`, m, leads);
}

function snagHook({ signal, leads }: Plan, subject: string, m: Material): string {
  if (signal.kind === "plain-snag") return opened(`${capitalize(subject)}. Now what?`, m, leads);
  return opened(asQuestion(readPhrase(`why ${subject}`)) ?? subject, m, leads);
}

/** It finishes a thought in a hook. A price would be a number nobody has worked out yet. */
function sumIn(signal: Signal): string | null {
  return isSum(signal) ? capitalize(signal.title!.toLowerCase().replace(/\bi\b/g, "I")) : null;
}

function jobHook({ signal, area, speaker, leads }: Plan, subject: string, m: Material): string {
  const job = m.inside(subject);
  if (signal.kind === "callout") return m.say(isHandedOver(area) ? `${speaker.callout}, would you trust an AI with ${job}?` : `${speaker.callout}, start with ${job}`);
  if (speaker.formal || speaker.style === "flowing") return m.say(`Let us begin with ${job}`);
  const sum = sumIn(signal);
  if (leads && speaker.opener?.follows === "topic") return m.say(openWith(speaker.opener, sum ?? "", job) ?? job);
  if (signal.kind === "price") return opened(`${subject}. ${sum ?? "What does that really cost?"}`, m, leads);
  const said = {
    landing: speaker.landings.find((item) => titleCase(item.text) === signal.title)?.text,
    method: speaker.method?.follows === "nothing" ? speaker.method.text : undefined,
    reveal: speaker.reveal?.text,
  }[signal.kind as string];
  if (said) return opened(`${subject}. ${said}`, m, leads);
  return opened(speaker.style === "punchy" && speaker.opener?.follows !== "clause" ? subject : `Today it's ${job}`, m, leads);
}

/** Any longer turns a first line into a paragraph, and "with a contract with the boring bits explained" trips over itself. */
const isEasyToSay = (subject: string) => countWords(subject) <= 7 && !/ with |,/.test(subject);

/** The first line is about the first episode, so that one has to be easy to say. */
function easiestFirst(picked: readonly string[]): string[] {
  const first = picked.find(isEasyToSay) ?? picked[0]!;
  return [first, ...picked.filter((subject) => subject !== first)];
}

function hookFor(plan: Plan): string {
  const subject = plan.picked[0]!;
  const m = readMaterial({ topic: subject }, plan.voice);
  const write = { claims: claimHook, snags: snagHook, jobs: jobHook }[plan.signal.subjects];
  return ownLine(plan.signal) ?? write(plan, subject, m);
}

/* ---------------------------- Why it's theirs -------------------------- */

function countOf(plan: Plan): string {
  const found = backing(plan.signal);
  if (plan.transcripts === 1) return "in the transcript you gave me";
  return found === plan.transcripts ? `in all ${found} transcripts` : `in ${found} of your ${plan.transcripts} transcripts`;
}

/** What the neighbours are doing instead, said only when it helps this idea. */
function neighbours({ signal, posts }: Plan): string {
  const lists = posts.filter((post) => /\b(?:these )?\d+ (?:\p{L}+ ){0,2}(?:tools|apps|things|ways|tips|hacks|ideas)\b|\bnumber one\b|^\s*1[.)]/imu.test(post.text)).length;
  const tests = posts.filter((post) => /\bi (?:tested|tried|compared|timed|counted|measured)\b/i.test(post.text)).length;
  if (posts.length < 2) return "";
  if (signal.kind === "verdict" && tests === 0) return ` None of the ${posts.length} posts you pasted from others shows a test.`;
  if (lists >= 2 && signal.kind !== "verdict" && signal.kind !== "checklist") return ` ${lists} of the ${posts.length} posts you pasted from others are lists, so this won't look like them.`;
  return "";
}

/** A quote that ends a sentence, with a single stop inside it. */
const cite = (text: string) => `"${text.replace(/"/g, "'").replace(/[.,;:\s]+$/, "")}${/[?!]$/.test(text) ? "" : "."}"`;

function rationaleFor(plan: Plan): string {
  const { signal, area, speaker, voice, leads } = plan;
  const said = cite(signal.quotes[0]!.text);
  const also = signal.quotes[1] ? ` And ${cite(signal.quotes[1].text)}` : "";
  const land = speaker.landings.find((item) => titleCase(item.text) === signal.title)?.text ?? signal.title;
  const asked = speaker.eitherOr?.text ?? "";
  const isAnswered = signal.quotes.every((quote) => countWords(quote.text) > countWords(asked));
  const isThin = voice.confidence.level === "low";
  const lines: Record<SignalKind, string> = {
    verdict: `You ask "${asked}" ${countOf(plan)}${isAnswered ? ", and you answer it every time" : ""}. The show already exists. It only needs the name.`,
    method: `You say "${speaker.method?.text}" ${countOf(plan)}, right before the how. Every episode can hinge on it.`,
    landing: `You say "${land}" when it's done, ${countOf(plan)}. It's a finishing line already, and it's short enough to be a title.`,
    reveal: `You stop for the same moment ${countOf(plan)}: ${said} It's a moment worth building a show round.`,
    callout: `You say "${capitalize(speaker.callout ?? "")}" ${countOf(plan)}. A show with their name on it gives them a reason to come back.`,
    asked: `People already ask, and you've said so on camera: ${said} Every question is an episode somebody wants.`,
    mistake: `You tell people where you went wrong: ${said} Nobody else can tell that one, and it's easier to trust than a tip.`,
    belief: `You already argue with what people are told: ${said}${also}`,
    price: `You say the numbers out loud ${countOf(plan)}: ${said} A total gives people something to check.`,
    tally: `You keep count out loud: ${said} A number that goes up is a reason to come back and see the next one.`,
    "before-after": `You've already told both ends of the same story: ${said}`,
    checklist: `You've got a list you work through: ${said} Each thing on it is an episode.`,
    "plain-ask": leads
      ? `No habit shows up often enough to build on yet, so this one is plain on purpose. It starts from lines like ${said}`
      : `Plainer than the others, and easier to film on a tired day. ${signal.shown ? "You already explain things as you go" : "It starts from lines like"}: ${said}`.replace("like:", "like"),
    "plain-belief": signal.shown
      ? `You don't mind disagreeing: ${said} Things people have been told give that something to push against.`
      : `You speak from what you've seen yourself, as in ${said} That's what a tired old belief needs next to it.`,
    "plain-job": signal.shown
      ? `You talk about things people can see: ${said} Showing them, a few at a time, is a series.`
      : `It gives lines like ${said} something to stand next to.`,
    "plain-snag": signal.shown
      ? `You notice when something isn't right: ${said} Small things that go wrong never run out.`
      : `Small things that go wrong never run out, and you already tell small stories: ${said}`,
  };
  if (!leads) return lines[signal.kind];
  const surer = isThin ? " Add more transcripts and all of this gets surer." : "";
  const guess = area.isOwnWords ? " I don't know your subject well, so the episodes are built from things you named. Swap in better ones." : "";
  return `${lines[signal.kind]}${neighbours(plan)}${guess}${surer}`;
}

/* ---------------------------- Fit -------------------------------------- */

const EFFORT: Record<SignalKind, readonly [SeriesIdea["effort"], string]> = {
  verdict: ["Medium", "Weekly"],
  method: ["Low", "Weekly"],
  landing: ["Medium", "Weekly"],
  reveal: ["High", "Twice a month"],
  callout: ["Medium", "Weekly"],
  asked: ["Low", "Weekly"],
  mistake: ["Low", "Weekly"],
  belief: ["Low", "Weekly"],
  price: ["Medium", "Twice a month"],
  tally: ["Low", "Weekly"],
  "before-after": ["High", "Monthly"],
  checklist: ["Low", "Weekly"],
  "plain-ask": ["Low", "Weekly"],
  "plain-belief": ["Low", "Weekly"],
  "plain-job": ["Medium", "Weekly"],
  "plain-snag": ["Low", "Weekly"],
};

/**
 * Out of 100, the same sum as the niche-series-finder skill:
 *
 * - Evidence: 30 when three or more transcripts back it up, 20 for two, 10 for one or for a plain idea
 * - Legs: 25 for ten or more episodes in sight, 15 for eight or nine, 10 below that
 * - Sounds like them: 15 when the name or a fixed part of the recipe is their own phrase, 5 when it's neutral
 * - Asked for: 15 when somebody has asked, 8 when it matches what people search for, 0 for neither
 * - Effort: 15 for Low, 10 for Medium, 5 for High
 */
export function fitOf({ signal, inSight, voice, speaker, area }: Pick<Plan, "signal" | "inSight" | "voice" | "speaker" | "area">): number {
  const backed = isPlain(signal) ? 1 : backing(signal);
  const evidence = backed >= 3 ? 30 : backed === 2 ? 20 : 10;
  const legs = inSight >= 10 ? 25 : inSight >= 8 ? 15 : 10;
  const isTheirs = signal.title !== null || recipeFor({ signal, speaker, area }).some((part) => part.startsWith('"'));
  const soundsLikeThem = isTheirs ? 15 : 5;
  const askedFor = signal.asked ? 15 : voice.niche.keywords.length > 0 ? 8 : 0;
  const effort = { Low: 15, Medium: 10, High: 5 }[EFFORT[signal.kind][0]];
  return evidence + legs + soundsLikeThem + askedFor + effort;
}

export function buildSeries(given: Plan): SeriesIdea {
  const plan: Plan = { ...given, picked: easiestFirst(given.picked) };
  const { signal, format, area, voice, picked } = plan;
  const name = signal.title ?? plainName(signal.kind, area, voice);
  const [effort, cadence] = EFFORT[signal.kind];
  const episodes = picked.map((subject) => episodeTitle(signal.kind, subject));
  return {
    id: draftId("series", [name, ...episodes].join("|")),
    name,
    premise: premiseFor(plan),
    format,
    rationale: rationaleFor(plan),
    evidence: signal.quotes.slice(0, 3).map((quote) => quote.text),
    recipe: recipeFor(plan),
    episodes,
    hook: hookFor(plan),
    cadence,
    effort,
    fit: fitOf(plan),
  };
}
