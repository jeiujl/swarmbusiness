import { asQuestion, bareName, figuresIn, trimTail } from "../../brief";
import type { Material } from "../../brief/material";
import { isForeign } from "../../brief/shape";
import { capitalize, countWords, decapitalize, fold, sentences, stop } from "../../text";
import type { Hook, Score, ScoreCheck } from "../../types";
import { IDEAL_WORDS, type HookCheckId } from "./checks";
import type { Candidate, Judge } from "./choose";
import { countsIn, readHook } from "./read";
import { withOpener } from "./write";

/** The one change worth making to a hook, and why the winner won. */

function checkOn(score: Score, id: HookCheckId): ScoreCheck {
  return score.lines.flatMap((line) => line.checks).find((check) => check.id === id)!;
}

function missingOn(score: Score, id: HookCheckId): number {
  const { max, earned } = checkOn(score, id);
  return max - earned;
}

/** The first thing a note quotes, which is the evidence it was given for. */
function quotedIn(check: ScoreCheck): string | null {
  return /^"([^"]+)"/.exec(check.note)?.[1] ?? null;
}

/* ---------------------------- The fix ---------------------------------- */

/** Below this it isn't worth touching a line that works. */
const WORTH_IT = 3;
/** Under this a hook needs a new idea, not a tweak. */
const NEEDS_REPLACING = 52;

interface Fix {
  kind: string;
  gain: number;
  text: string;
}

/** Can go without breaking the sentence. */
const PADDING = /\b(?:completely|totally|absolutely|literally|truly|really|basically|actually|amazing|incredible|ultimate|entire|powerful|insane|epic) /gi;

/** Changes that can be made here and now, then scored again. */
function rewrites(hook: Candidate, material: Material, judge: Judge): Fix[] {
  const { text } = hook;
  const { speaker, inside } = material;
  const all = sentences(text).map((item) => item.text);
  const last = all.at(-1) ?? "";
  const shorterLast = countWords(text) > IDEAL_WORDS ? trimTail(last, Math.max(4, countWords(last) - 1), true) : null;
  const padding = PADDING.exec(text)?.[0].trim().toLowerCase();
  PADDING.lastIndex = 0;
  const talksToThem = /\b(?:you|your)\b/i.test(text) && !/\bif you\b/i.test(text);
  const opened = speaker.opener && !fold(text).startsWith(fold(speaker.opener.text)) ? withOpener(text, material) : null;
  const calledOut = speaker.callout && talksToThem && all.length === 1 ? `${capitalize(speaker.callout)}, ${inside(text)}${/[?!]$/.exec(text)?.[0] ?? "."}` : null;

  const options: readonly (readonly [kind: string, line: string | null | undefined, lead: string])[] = [
    ["padding", padding && text.replace(PADDING, ""), `Drop "${padding}"`],
    ["cut", shorterLast && stop([...all.slice(0, -1), shorterLast].join(" ")), "Cut the end"],
    ["cut", all.length > 1 && countWords(all[0]!) >= 5 ? all[0] : null, "Stop after the first sentence"],
    ["callout", calledOut, "Say who it's for"],
    ["opener", opened, "Open it the way you open"],
  ];
  return options.flatMap(([kind, line, lead]) => {
    if (!line || countWords(line) > 16) return [];
    const gain = judge(line).score.total - hook.score.total;
    return [{ kind, gain, text: `${lead}: "${line}" That adds ${gain}.` }];
  });
}

/** A better line from the same brief, for a hook that has nothing to build on. */
function replacement(hook: Candidate, pool: readonly Candidate[]): Fix[] {
  const better = pool.find((item) => item.source === "found" || item.source === "did") ?? pool.find((item) => item.source !== "gap");
  if (!better || hook.score.total >= NEEDS_REPLACING) return [];
  const gain = better.score.total - hook.score.total;
  const lead = {
    found: "Swap the promise for what happened",
    did: "Swap the promise for what you did",
    claim: "Start on the claim",
    stakes: "Start on what's at stake",
    takeaway: "Start on the advice",
    topic: "Start on the question",
    gap: "",
  }[better.source];
  return [{ kind: "replace", gain, text: `${lead}: "${better.text}" That's worth ${gain} more.` }];
}

/** What the brief has that this line leaves out. Only the creator can work these in. */
function additions({ text, score }: Candidate, material: Material): Fix[] {
  const { name, risk, claim, story, found, did, inside } = material;
  const has = (words: string) => fold(text).includes(fold(words));
  const figure = [found, did].flatMap((phrase) => figuresIn(phrase.sentences.join(" "))).find((item) => !has(item.text) && !/^one\b/i.test(item.text));
  const question = asQuestion(claim, "really") ?? asQuestion(material.topic);
  const label = name && bareName(name);
  const missing = (id: HookCheckId) => missingOn(score, id);
  const verdict = missing("holds-back") === 7 ? quotedIn(checkOn(score, "holds-back")) : null;
  const vague = missing("concrete") > 1 ? quotedIn(checkOn(score, "concrete")) : null;
  const flagged = missing("avoid") > 0 ? quotedIn(checkOn(score, "avoid")) : null;

  const options: readonly (Fix | false | null)[] = [
    !!flagged && { kind: "avoid", gain: missing("avoid") + 4, text: `Swap "${flagged}" for a word you'd say out loud.` },
    !!verdict && { kind: "verdict", gain: 7, text: `Take out "${verdict}". It gives the ending away, and holding it back is worth 7.` },
    !!figure && missing("number") === 7 && { kind: "number", gain: 7, text: `Get "${figure.text}" in there. A number only you have is worth 7.` },
    !figure && missing("number") === 7 && { kind: "number", gain: 5, text: "Add a number only you have, like how long it took or how many you tried. It's worth 7." },
    !!label && !has(label) && missing("named-thing") > 4 && { kind: "name", gain: missing("named-thing") + 1, text: `Say what it's about. "${capitalize(label)}" isn't in it, and naming the thing is worth ${missing("named-thing")}.` },
    !!risk && missing("consequence") > 5 && { kind: "stakes", gain: missing("consequence") - 1, text: `Say what's at stake. You wrote "${material.stakes.text}", and none of that is in here.` },
    !risk && missing("consequence") > 5 && { kind: "stakes", gain: missing("consequence") - 2, text: `Say what they'd lose or save. It's worth ${missing("consequence")}, and there's nothing about it in your brief yet.` },
    !!story && missing("tension") === 8 && !has(inside(story)) && { kind: "tension", gain: 6, text: `Set it against what you did: "${stop(capitalize(inside(story)))}"` },
    !!question && missing("open-loop") > 5 && !has(question) && { kind: "question", gain: missing("open-loop") - 1, text: `Leave them with a question: "${question}"` },
    !!vague && { kind: "vague", gain: missing("concrete"), text: `Swap "${vague}" for something they can see.` },
  ];
  return options.filter((item): item is Fix => !!item);
}

/**
 * The change that adds the most. `given` holds the advice already handed out in
 * this report: when two fixes are about as good, the hook gets the fresh one.
 */
export function bestFix(hook: Candidate, pool: readonly Candidate[], material: Material, judge: Judge, given: Set<string>): string | null {
  if (isForeign(hook.text)) return null;
  const { gaps } = readHook(hook.text);
  if (gaps.length > 0) {
    const list = gaps.length > 1 ? `${gaps.slice(0, -1).join(", ")} and ${gaps.at(-1)}` : gaps[0]!;
    return `Fill in ${list}. A gap can't be filmed, so it scores nothing.`;
  }
  const fixes = [...replacement(hook, pool), ...rewrites(hook, material, judge), ...additions(hook, material)]
    .filter((fix) => fix.gain >= WORTH_IT)
    .sort((a, b) => b.gain - a.gain);
  const best = fixes.find((fix) => !given.has(fix.kind) && fix.gain >= fixes[0]!.gain - 3) ?? fixes[0];
  if (!best) return null;
  given.add(best.kind);
  return best.text;
}

/* ---------------------------- The verdict ------------------------------ */

const LOOPS: Record<string, string> = {
  "direct-question": "it asks something they'll want settled",
  "claim-on-trial": "they'll want to know whether it's true",
  contrarian: "it goes against what they've been told",
  "number-result": "they'll want to know how that happened",
  "story-drop": "it starts a story and stops halfway",
  "costly-mistake": "they'll wonder if they're doing it too",
  callout: "the right people will know it's about them",
  command: "they'll want to know why",
};

/** Why each check would make a line win, in words that finish "because…". */
function reasonFor(id: HookCheckId, { formula, score, text, seconds }: Hook): string | null {
  const quoted = quotedIn(checkOn(score, id));
  const counted = countsIn(readHook(text)).find((count) => count.source === "counted");
  const reasons: Partial<Record<HookCheckId, string | null>> = {
    "open-loop": LOOPS[formula] ?? null,
    tension: formula === "contrarian" ? null : "it puts two things side by side that don't fit",
    number: counted ? `"${counted.text}" is a number only you have` : null,
    "named-thing": quoted && `"${quoted}" is easy to picture`,
    "for-whom": quoted && `"${quoted}" tells the right people it's for them`,
    consequence: quoted && `"${quoted}" is something they'd feel`,
    "holds-back": "it keeps the result for later",
    short: `it's over in ${seconds} seconds`,
    phrase: "it opens the way you do",
  };
  return reasons[id] ?? null;
}

function reasonsFor(winner: Hook, others: readonly Hook[]): string[] {
  const usual = (id: HookCheckId) => others.reduce((total, hook) => total + checkOn(hook.score, id).earned, 0) / Math.max(1, others.length);
  const lead = (id: HookCheckId) => checkOn(winner.score, id).earned - usual(id);
  return (["open-loop", "number", "phrase", "consequence", "for-whom", "tension", "named-thing", "short", "holds-back"] as const)
    .filter((id) => missingOn(winner.score, id) === 0)
    .map((id) => ({ lead: lead(id), reason: reasonFor(id, winner) }))
    .filter((item) => item.reason !== null)
    .sort((a, b) => b.lead - a.lead)
    .slice(0, 2)
    .map((item) => item.reason!);
}

function isBlank({ topic, claim, story, findings, risk, advice }: Material): boolean {
  const unread = [topic, claim].every((phrase) => phrase.shape === "empty" || phrase.shape === "loose");
  return unread && !story && !risk && !advice && findings.length === 0;
}

export function verdictOn(hooks: readonly Hook[], material: Material): string {
  const [winner, ...others] = hooks;
  if (!winner) return "There's nothing to rank yet. Add a topic to your brief.";
  if (isForeign(material.topic.text)) return "I can only write in English for now, so these are shapes to fill in.";
  if (isForeign(winner.text)) return "The top one isn't in English, and these checks only read English. Go by your ear, not the score.";
  if (isBlank(material) && winner.origin === "drafted") {
    return material.topic.shape === "loose"
      ? "I couldn't make a sentence out of your topic, so these are shapes to fill in. Try it in a few plain English words."
      : "There's no topic in your brief yet, so these are shapes to fill in. They'll score once you do.";
  }
  const { gaps } = readHook(winner.text);
  if (gaps.length > 0) return `Nothing here is ready to film. The top one still needs ${gaps[0]}.`;
  const reasons = reasonsFor(winner, others);
  const which = winner.origin === "yours" ? "Yours" : "The top one";
  if (reasons.length === 0) return `${which} is the best of these, but none of them will stop anyone yet. Add what you did and what happened to your brief.`;
  return `${which} wins because ${decapitalize(reasons.join(", and "))}.`;
}
