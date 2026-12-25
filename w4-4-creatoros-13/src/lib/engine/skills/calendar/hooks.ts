import { anyOne, asQuestion, makesClaims, readPhrase } from "../../brief";
import { gist, sharesGist, type Material } from "../../brief/material";
import { baseOf, isVerb } from "../../brief/verbs";
import { capitalize, countWords, fold, stop, unstop } from "../../text";
import type { SeriesIdea } from "../../types";
import { mannerOf, type Manner } from "../comment-replies/manner";

/**
 * First lines for the episodes a series already has. One title can be opened in
 * several ways, so a month of the same show doesn't open the same way each week.
 */

const MAX_WORDS = 17;

type Maybe = string | null | undefined | false;

const compact = (lines: readonly Maybe[]) => lines.filter((line): line is string => !!line);

/** "The app that writes your invoices": a thing that makes a promise about itself. */
const PITCH = /^(?:The|A|An) (.+?) that (.+)$/;

/** "Fact or hype?" belongs to the show that hands out verdicts. */
const givesVerdicts = (idea: SeriesIdea | null) => idea === null || idea.format === "verdict";

function pitchWays(title: string, idea: SeriesIdea | null, m: Material): string[] {
  const [, thing = "", does = ""] = PITCH.exec(title) ?? [];
  const [verb = "", ...rest] = does.split(" ");
  const base = isVerb(verb, "s") ? [baseOf(verb)!, ...rest].join(" ") : null;
  const one = anyOne(`the ${thing}`);
  if (m.speaker.formal) return compact([`There is now ${one} that ${does}`, base && `Would you allow ${one} to ${base}?`, base && `Can ${one} really ${base}?`]);
  return compact([
    `This ${thing} says it ${does}`,
    base && `Would you let ${one} ${base}?`,
    `What happens when ${one} ${does}?`,
    givesVerdicts(idea) && m.speaker.eitherOr && `${title}. ${m.speaker.eitherOr.text}`,
    base && `Can ${one} really ${base}?`,
  ]);
}

function beliefWays(title: string, m: Material, manner: Manner): string[] {
  const phrase = readPhrase(title.replace(/^["\u201C]|["\u201D]$/g, ""), { expect: "statement" });
  const { text } = phrase;
  // "Who told you you have to" is a stutter.
  const isAboutYou = /^you\b/i.test(text);
  if (manner === "formal") return compact([`Many people believe that ${text}`, asQuestion(phrase), `You may well have been told that ${text}`, `It is easy to believe that ${text}`]);
  if (manner === "chatty") return compact([asQuestion(phrase, "really"), `so everyone says ${text}`, `you know how people say ${text}?`]);
  return compact([asQuestion(phrase, "really"), `Everyone says ${text}`, !isAboutYou && `Who told you ${text}?`, `"${capitalize(unstop(text))}." Says who?`]);
}

const ONE_QUESTION: Record<Manner, string> = { dry: "Fair question.", brisk: "Quick one.", chatty: "okay this one's good.", formal: "Let us take one question.", plain: "One question today." };

function snagWays(title: string, manner: Manner): string[] {
  const subject = title.replace(/^when /i, "");
  const why = asQuestion(readPhrase(`why ${subject}`));
  if (manner === "formal") return compact([why, `What can you do when ${subject}?`, `It is frustrating when ${subject}`]);
  if (manner === "chatty") return compact([why, `so what do you do when ${subject}?`, `${title}, try this`]);
  return compact([why, `${title}, do this`, `${capitalize(subject)}. Now what?`]);
}

/** Works for anything they can point a camera at: "Dinner before swimming", "The end of a loaf". */
const JOB: Record<Manner, readonly string[]> = {
  dry: ["{Job}. How hard can it be?", "Today it's {job}", "{Job}. I'll go first", "This week's problem is {job}", "{Job}. What could go wrong?"],
  brisk: ["Right. {Job}", "Today it's {job}", "{Job}. No messing about", "We're doing {job}", "{Job}. Let's go"],
  chatty: ["so today it's {job}", "today's job is {job}", "okay, {job}, come and look", "I'm doing {job} today", "right, {job}"],
  formal: ["Let us look at {job}", "A few minutes on {job}", "This one is about {job}", "Today, {job}", "I would like to talk about {job}"],
  plain: ["Today it's {job}", "{Job}. Have a look", "This one's about {job}", "Next up, {job}", "{Job}, in one go"],
};
const HANDED_OVER = ["Would you trust an AI with {job}?", "What does an AI do with {job}?", "{Job}. The AI's turn", "Today an AI gets {job}"];

function jobWays(title: string, idea: SeriesIdea | null, m: Material, manner: Manner): string[] {
  const { landings, method, eitherOr } = m.speaker;
  const landing = landings.find((phrase) => countWords(phrase.text) > 1);
  // A series that is named after a phrase already opens on it, and another show's phrase would confuse the two.
  const own = idea
    ? [givesVerdicts(idea) && eitherOr && `{Job}. ${eitherOr.text}`]
    : [method?.follows === "nothing" && `{Job}. ${method.text}`, landing && `{Job}. ${landing.text}`];
  const isHandedOver = idea ? /\btrust an ai with\b/i.test(idea.hook) : m.voice.niche.label === "AI tools";
  const lines = isHandedOver ? HANDED_OVER : [...compact(own), ...JOB[manner]];
  const job = m.inside(title);
  return lines.map((line) => line.replace("{job}", job).replace("{Job}", title));
}

/** The episode the series' first line was written for. Null when it's about the show: "I walked off once and we had toast for dinner." */
export function episodeOfHook({ hook, episodes }: SeriesIdea): string | null {
  const said = gist(hook);
  return episodes.find((title) => sharesGist(title, said)) ?? null;
}

/** The series' own first line, with this episode in place of the one it was written for. */
function asSeriesOpens(title: string, idea: SeriesIdea, m: Material): string | null {
  const first = (episodeOfHook(idea) ?? "").replace(/^["\u201C]|["\u201D]$/g, "");
  const { opener } = m.speaker;
  // Their opener belongs on the first one. On every one it would be an impression of them.
  const hook = opener && idea.hook.startsWith(`${opener.text}. `) ? idea.hook.slice(opener.text.length + 2) : idea.hook;
  // "Start with herbs" is advice they gave. "Start with bees this high up" would be ours.
  if (!first || /\[|\bstart with\b/i.test(hook)) return null;
  const said = title.replace(/^["\u201C]|["\u201D]$/g, "");
  if (hook.includes(first)) return hook.replace(first, () => said);
  return hook.includes(m.inside(first)) ? hook.replace(m.inside(first), () => m.inside(said)) : null;
}

function waysFor(title: string, idea: SeriesIdea | null, m: Material, manner: Manner): string[] {
  const isPitched = idea ? / says it /.test(idea.hook) : m.voice.niche.label === "AI tools";
  if (/^["\u201C]/.test(title)) return beliefWays(title, m, manner);
  if (/\?$/.test(title)) return [title, `${ONE_QUESTION[manner]} ${title}`];
  if (/^when \S/i.test(title)) return snagWays(title, manner);
  const [, thing = ""] = PITCH.exec(title) ?? [];
  if (thing && (isPitched || makesClaims(`the ${thing}`))) return pitchWays(title, idea, m);
  return jobWays(title, idea, m, manner);
}

/**
 * Every line this episode could open on, best first. The series' own first line
 * goes on the episode it was written for, or on whichever one opens the show.
 */
export function hooksFor(title: string, idea: SeriesIdea | null, m: Material, opensShow = false): string[] {
  const owner = idea && episodeOfHook(idea);
  const ownsHook = idea !== null && (owner === null ? opensShow : owner === title);
  const transferred = idea && !ownsHook ? asSeriesOpens(title, idea, m) : null;
  const ways = [...(transferred ? [transferred] : []), ...waysFor(title, idea, m, mannerOf(m.voice))].map((line) => m.say(line));
  const fitting = ways.filter((line) => countWords(line) <= MAX_WORDS);
  const lines = ownsHook ? [stop(idea.hook), ...fitting] : fitting.length > 0 ? fitting : [stop(title)];
  return [...new Map(lines.map((line) => [fold(line), line])).values()];
}
