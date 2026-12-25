import { spellNumber } from "../../brief";
import { gist, type Material } from "../../brief/material";
import { capitalize, findSlots, fold } from "../../text";
import type { SeriesIdea } from "../../types";
import { mannerOf, type Manner } from "../comment-replies/manner";
import { subjectsFor } from "../series-finder/subjects";
import { hooksFor } from "./hooks";

/** The posts between the series: a line that works alone, a question for the people already there, one ask. */

export interface OneOff {
  title: string;
  /** Best first. The planner takes the first that doesn't echo the post before it. */
  hooks: string[];
  kind: "episode" | "vote" | "question" | "ask" | "prompt";
}

const bareTitle = (title: string) => title.replace(/^["\u201C]|["\u201D]$/g, "");

/* ---------------------------- Things to make --------------------------- */

/** Takes one from each list in turn. */
function interleave<T>(lists: readonly (readonly T[])[]): T[] {
  const longest = Math.max(0, ...lists.map((list) => list.length));
  return Array.from({ length: longest }, (_, at) => lists.flatMap((list) => (at < list.length ? [list[at]!] : []))).flat();
}

/** "Number [which one you're on]" belongs to the show that keeps count. */
function withoutGapsFirst(hooks: readonly string[]): string[] {
  const complete = hooks.filter((hook) => findSlots(hook).length === 0);
  return complete.length > 0 ? complete : [...hooks];
}

/** Episodes of the ideas that didn't become a series this time, then anything else there is to say in their niche. */
export function episodesToSpare(ideas: readonly SeriesIdea[], m: Material): OneOff[] {
  const own = interleave(ideas.map((idea) => idea.episodes.map((title) => ({ title, idea }))));
  const niche = subjectsFor(m.voice.niche.label);
  const isPitch = (claim: string) => /^(?:The|A|An) \S+/.test(claim) && / that /.test(claim);
  const others = niche
    ? interleave([niche.claims.map((claim) => (isPitch(claim) ? claim : `"${claim}"`)), niche.snags.map((snag) => `When ${snag}`), niche.jobs.map(capitalize)])
    : [];
  return [
    ...own.map(({ title, idea }): OneOff => ({ title, hooks: withoutGapsFirst(hooksFor(title, idea, m)), kind: "episode" })),
    ...others.map((title): OneOff => ({ title, hooks: hooksFor(title, null, m), kind: "episode" })),
  ];
}

/**
 * For somebody with nothing to go on yet. Every one of them asks for something
 * only they know, because a made-up post about nothing would be worse than a gap.
 */
const PROMPTS: readonly (readonly [title: string, hook: string])[] = [
  ["The question you get most", "[the question you get most]"],
  ["What you stopped buying", "I don't buy [what you stopped buying] any more."],
  ["The mistake you made first", "I got this wrong for [how long]: [what you got wrong]."],
  ["One thing for a beginner", "If you're new to this, [the one thing you'd tell a beginner]."],
  ["What you don't believe any more", "I used to think [what you used to think]."],
  ["The part nobody sees", "Nobody sees this bit: [the part of the job nobody sees]."],
  ["How long it really takes", "People ask how long it takes. [how long it really takes]."],
  ["Before and after", "This is [what it looked like before]."],
  ["The tool you'd replace tomorrow", "If this broke, I'd buy another one tomorrow: [the thing you couldn't work without]."],
  ["Advice you ignored", "Everyone told me to [the advice you ignored]."],
  ["What it cost you", "This cost me [what it cost]."],
  ["Where to start", "Start with [where you'd start]."],
  ["Something small that went right", "[something small that went right this week]"],
  ["What you check first", "First I look at [what you check first]."],
  ["The bit everyone rushes", "Slow down for [the bit everyone rushes]."],
  ["What you'd never do again", "I won't [what you'd never do again] again."],
  ["Why you started", "I started because [why you started]."],
  ["The cheap version", "You don't need [the expensive thing]."],
  ["A job you nearly turned down", "I nearly said no to [the job you nearly turned down]."],
  ["The thing you always explain twice", "[the thing you always have to explain twice]"],
  ["What you'd do with one hour", "If you've only got an hour, [what you'd do with an hour]."],
  ["Somebody who taught you something", "[who taught you] told me [what they told you]."],
  ["The warning sign", "If you see [the warning sign], stop."],
  ["What a normal day looks like", "It's [what time you start], and [what you're doing]."],
];

export function promptsFor(m: Material): OneOff[] {
  return PROMPTS.map(([title, hook]) => ({ title, hooks: [m.say(hook)], kind: "prompt" }));
}

/* ---------------------------- Questions -------------------------------- */

const VOTE: Record<Manner, readonly [string, string]> = {
  dry: ['"{a}" or "{b}". Choose my week for me.', 'You pick. "{a}" or "{b}"?'],
  brisk: ['"{a}" or "{b}"? Pick one.', 'You choose. "{a}" or "{b}"?'],
  chatty: ['help me pick, "{a}" or "{b}"?', 'do I do "{a}" next or "{b}"?'],
  formal: ['Which would you find more useful: "{a}" or "{b}"?', 'Shall I cover "{a}" or "{b}" next?'],
  plain: ['"{a}" or "{b}": which one next?', 'Pick one: "{a}" or "{b}"?'],
};
const VOTE_TITLES = ["Let them pick the next one", "Let them pick again", "Two ideas, one winner", "The last vote"];

/** A choice between two things that could really be next. */
export function votesFrom(upcoming: readonly string[], m: Material): OneOff[] {
  const ways = VOTE[mannerOf(m.voice)];
  return VOTE_TITLES.flatMap((title, at) => {
    const [a, b] = [upcoming[at * 2], upcoming[at * 2 + 1]];
    if (!a || !b) return [];
    const said = (line: string) => line.replace("{a}", () => bareTitle(a)).replace("{b}", () => bareTitle(b));
    return [{ title, hooks: [ways[at % 2]!, ways[(at + 1) % 2]!].map((line) => m.say(said(line))), kind: "vote" as const }];
  });
}

const ASKED: readonly (readonly [title: string, hooks: Record<Manner, string>])[] = [
  ["What they've given up on", {
    dry: "What have you given up on with {label}? No judgement. Some judgement.",
    brisk: "What have you given up on with {label}? Be honest.",
    chatty: "so what have you given up on with {label}?",
    formal: "Is there anything about {label} you have given up on?",
    plain: "What have you given up on with {label}?",
  }],
  ["The question they never asked", {
    dry: "Ask me the thing about {label} you think everyone else already knows.",
    brisk: "One question about {label}. Go.",
    chatty: "what have you always wanted to ask about {label}?",
    formal: "Is there something about {label} you have always wanted to ask?",
    plain: "What have you always wanted to ask about {label}?",
  }],
  ["Show me yours", {
    dry: "Show me yours. I'll be polite.",
    brisk: "Show me yours.",
    chatty: "show me yours, I want to see",
    formal: "How is yours going? I would like to know.",
    plain: "How's yours going?",
  }],
  ["What they tried this week", {
    dry: "What did you try this week, and did it survive?",
    brisk: "Who tried it? Tell me what went wrong.",
    chatty: "did anyone try it this week, how did it go?",
    formal: "What did you try this week, and did it help?",
    plain: "Did anyone try it this week? How did it go?",
  }],
  ["What nobody warned them about", {
    dry: "What did nobody warn you about with {label}?",
    brisk: "What should somebody have told you about {label}?",
    chatty: "what do you wish somebody had told you about {label}?",
    formal: "What do you wish somebody had told you about {label}?",
    plain: "What do you wish somebody had told you about {label}?",
  }],
  ["What they want next", {
    dry: "Give me something to try next. Be cruel.",
    brisk: "Give me something hard for next week.",
    chatty: "what should I have a go at next?",
    formal: "Is there anything you would like me to cover next?",
    plain: "What should I do next?",
  }],
  ["The hardest part", {
    dry: "Which part of {label} makes you want to lie down?",
    brisk: "Hardest part of {label}? One word.",
    chatty: "which bit of {label} do you find hardest?",
    formal: "Which part of {label} do you find hardest?",
    plain: "Which part of {label} do you find hardest?",
  }],
  ["What worked", {
    dry: "Tell me one thing that worked. I need the morale.",
    brisk: "One thing that worked this month. Tell me.",
    chatty: "tell me one thing that went right this week",
    formal: "What is one thing that has gone well for you lately?",
    plain: "What's one thing that went right this week?",
  }],
];

export function questionsFor(m: Material): OneOff[] {
  const { label } = m.voice.niche;
  const manner = mannerOf(m.voice);
  const about = (line: string) => (label ? line.replace("{label}", label) : line.replace(/ (?:with|about|of) \{label\}/, ""));
  return ASKED.map(([title, hooks]) => ({ title, hooks: [m.say(about(hooks[manner]))], kind: "question" }));
}

/* ---------------------------- The one that asks ------------------------ */

const HOME_LIFE = /\b(?:kids?|children|sons?|daughters?|dogs?|cats?)\b/i;

/** A result they've already told people about, then whatever they have to offer. */
export function asksFor(m: Material): OneOff[] {
  const { facts, niche } = m.voice;
  const known = facts.filter((fact) => (fact.kind === "result" || fact.kind === "credential") && !HOME_LIFE.test(fact.text));
  const proud = known.map((fact) => capitalize(fact.text.replace(/^\d{1,2}(?= )/, (number) => spellNumber(number))));
  const lines: [string, string][] = [
    ...proud.slice(0, 2).map((fact, at): [string, string] => [at === 0 ? "What you can do for them" : "Another result, one ask", `${fact}. [how somebody can get your help].`]),
    ["Who you help", niche.audience ? `This is for ${niche.audience}: [what you offer].` : "This is for [who you help]: [what you offer]."],
    ["The result you're proudest of", "[the result you're proudest of]. [how to ask you for the same]."],
    ["What it costs, said out loud", "[what you offer] costs [your price]."],
    ["How to ask you", "If you want a hand with it, [how somebody can get your help]."],
  ];
  return lines.map(([title, hook]) => ({ title, hooks: [m.say(hook)], kind: "ask" }));
}

/** Two lines are the same when the words are, whatever the quotes and capitals. */
export const keyOf = (text: string) => fold(text).replace(/^on slides /, "");

/** "When the bedroom is too warm" and "Why is the bedroom too warm?" are one post. */
export function subjectOf(title: string): string {
  const carries = [...gist(title)].sort();
  return carries.length > 1 ? carries.join(" ") : keyOf(title);
}
