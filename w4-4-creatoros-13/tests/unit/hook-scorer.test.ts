import { describe, expect, it } from "vitest";
import { HOOK_FORMULAS, HOOK_RUBRIC } from "@/lib/engine/rubrics";
import { readNumber } from "@/lib/engine/lexicons/numbers";
import { classifyHook, rankHooks, scoreHook } from "@/lib/engine/skills/hook-scorer";
import { findTells } from "@/lib/engine/skills/humanizer";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { countWords, findSlots, fold } from "@/lib/engine/text";
import type { ContentBrief, Score, VoiceProfile } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures/maya";
import { HARD_TEXTS, TEST_VOICES } from "../fixtures/voices";

interface Creator {
  voice: VoiceProfile;
  brief: ContentBrief;
  said: string;
}

const creator = (input: Parameters<typeof cloneVoice>[0], brief: ContentBrief): Creator => ({
  voice: cloneVoice(input),
  brief,
  said: input.transcripts.map((item) => item.text).join(" "),
});

const maya = creator({ creator: MAYA.creator, transcripts: MAYA.transcripts }, MAYA.brief);
const tomas = creator(TEST_VOICES.TOMAS.input, TEST_VOICES.TOMAS.brief);
const ines = creator(TEST_VOICES.INES.input, TEST_VOICES.INES.brief);
const bex = creator(TEST_VOICES.BEX.input, TEST_VOICES.BEX.brief);
const thin = creator(TEST_VOICES.THIN.input, TEST_VOICES.THIN.brief);
const EVERYONE: Record<string, Creator> = { maya, tomas, ines, bex, thin };
const TAKES = [0, 1, 2];
const CASES = Object.keys(EVERYONE).flatMap((name) => TAKES.map((variant) => [name, variant] as const));

const total = (text: string, who?: Creator) => scoreHook(text, who?.voice).total;
const check = (score: Score, id: string) => score.lines.flatMap((line) => line.checks).find((item) => item.id === id)!;
const lineTotals = (score: Score) => score.lines.map((line) => line.earned);

/** Every number in a text, by value, so "eleven" and "11" are the same one. "One" is only a word. */
function numbersIn(text: string): number[] {
  const all = text.toLowerCase().replace(/[£$€]/g, " ").split(/\s+/).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""));
  const found: number[] = [];
  for (let at = 0; at < all.length; at++) {
    const number = readNumber(all, at);
    if (!number) continue;
    if (number.value !== 1) found.push(number.value);
    at += number.length - 1;
  }
  return found;
}

/**
 * What a sharp editor would give each line. The ranges came first and the
 * checks were tuned to land in them, never the weights.
 */
type Row = readonly [low: number, high: number, text: string, who?: Creator, formula?: string];
const TABLE: readonly Row[] = [
  // The worked example in the hook-scorer skill.
  [87, 87, "Would you post the same tip 11 times? This AI planner would.", maya, "direct-question"],
  [80, 80, "Okay, so this AI planner fills your whole month. I gave it a fake bakery.", maya, "claim-on-trial"],
  [76, 76, "This AI planner wrote 30 posts. I've read one of them 11 times.", maya, "number-result"],
  [48, 48, "This AI tool will completely change how you plan content", maya, "secret"],
  // Strong
  [68, 90, "I ran 30 AI posts past a bakery. 11 were the same tip in a different hat.", undefined, "number-result"],
  [72, 92, "I let an app run five client calls. Two of them got a deadline nobody agreed to.", undefined, "number-result"],
  [66, 88, "The packet says boil your gnocchi. The packet is wrong.", undefined, "claim-on-trial"],
  [65, 85, "You do not need to boil gnocchi.", tomas, "contrarian"],
  [64, 88, "This curry costs four pounds and feeds five of us.", tomas],
  [62, 88, "So the client opens the email and goes quiet.", undefined, "story-drop"],
  [72, 95, "This one setting on my phone cost me £400.", undefined, "costly-mistake"],
  [62, 86, "Everyone says wash your chicken. Please don't.", undefined, "contrarian"],
  [66, 92, "If you rent, your landlord is hoping you never read clause 14.", undefined, "callout"],
  [58, 84, "I put a whole chicken in the air fryer upside down.", tomas, "story-drop"],
  [64, 90, "Okay, so a guy on my feed says he built a whole website with one prompt.", maya, "claim-on-trial"],
  [60, 85, "Why do your tomatoes split the week before you pick them?", undefined, "direct-question"],
  // Fine, not finished
  [44, 68, "3 mistakes first-time buyers make", undefined, "list"],
  [48, 74, "Is oat milk bad for you?", undefined, "direct-question"],
  [42, 68, "How I edit a reel in ten minutes"],
  [50, 74, "Stop buying meal kits.", undefined, "command"],
  [44, 72, "Five dinners under five pounds.", undefined, "list"],
  [42, 68, "If you're a beginner, start with basil.", undefined, "callout"],
  [34, 60, "STOP scrolling. These 7 AI tools will replace your entire team this year.", undefined, "list"],
  [40, 64, "Chatbots are dead. Here's what the top 1% are using instead 👀", undefined, "contrarian"],
  [38, 62, "I automated my entire business in one weekend and I'm never going back."],
  // Weak
  [20, 48, "This AI feels illegal to know 🤯", undefined, "secret"],
  [5, 34, "Hey guys, welcome back to my channel"],
  [5, 40, "Today I want to talk about productivity"],
  [15, 45, "You won't believe what happened next"],
  [5, 38, "Consistency is key"],
  [5, 34, "Unlock your full potential with these amazing tips"],
  [10, 44, "5 tips for success", undefined, "list"],
  [5, 40, "Let's talk about mindset"],
  [0, 30, "In today's fast-paced world, creating content can feel overwhelming."],
  [25, 48, "Are you struggling to grow on social media?", undefined, "direct-question"],
  [5, 38, "I'm so excited to share this with you"],
  [10, 44, "Here are some things I learned this year"],
  [10, 45, "This changed my life"],
  [0, 20, "hi"],
  // Nothing to score
  [0, 0, ""],
  [0, 5, "🔥🔥🔥"],
  [0, 5, "[your hook]"],
  [0, 30, "[Topic] is [claim]."],
  [5, 45, "I tried [tool name] for [how long]. Here's [what happened]."],
];

describe("scoring", () => {
  it.each(TABLE.map(([low, high, text, who, formula]) => ({ low, high, text, who, formula })))("$low to $high: $text", ({ low, high, text, who, formula }) => {
    const score = total(text, who);
    expect(score).toBeGreaterThanOrEqual(low);
    expect(score).toBeLessThanOrEqual(high);
    if (formula) expect(classifyHook(text)).toBe(formula);
  });

  it("scores the skill's own example line by line, as printed in its guide", () => {
    expect(lineTotals(scoreHook("Would you post the same tip 11 times? This AI planner would.", maya.voice))).toEqual([21, 20, 17, 16, 13]);
    expect(lineTotals(scoreHook("Okay, so this AI planner fills your whole month. I gave it a fake bakery.", maya.voice))).toEqual([25, 13, 11, 16, 15]);
    expect(lineTotals(scoreHook("This AI planner wrote 30 posts. I've read one of them 11 times.", maya.voice))).toEqual([21, 20, 6, 16, 13]);
    expect(lineTotals(scoreHook("This AI tool will completely change how you plan content", maya.voice))).toEqual([4, 3, 11, 20, 10]);
  });

  it("keeps to the rubric and adds up", () => {
    for (const [, , text, who] of TABLE) {
      const score = scoreHook(text, who?.voice);
      expect(score.lines.map((line) => [line.id, line.max])).toEqual(HOOK_RUBRIC.map((line) => [line.id, line.max]));
      expect(score.lines.flatMap((line) => line.checks)).toHaveLength(14);
      for (const line of score.lines) {
        expect(line.earned).toBe(line.checks.reduce((sum, item) => sum + item.earned, 0));
        for (const item of line.checks) expect(item.earned).toBeLessThanOrEqual(item.max);
      }
      expect(score.total).toBe(score.lines.reduce((sum, line) => sum + line.earned, 0));
    }
  });

  it("tells a weak line from a strong one by a distance", () => {
    const weak = total("This AI tool will completely change how you plan content");
    const strong = total("I ran 30 AI posts past a bakery. 11 were the same tip in a different hat.");
    expect(strong - weak).toBeGreaterThan(25);
  });

  it("points at the words it's judging", () => {
    const score = scoreHook("This AI tool will completely change how you plan content", maya.voice);
    expect(check(score, "concrete").note).toContain('"completely"');
    expect(check(score, "holds-back").note).toContain('"will completely change"');
    expect(check(score, "number").note).toBe("There's no number in it.");
    for (const item of score.lines.flatMap((line) => line.checks)) expect(item.note).toMatch(/[.?!]$/);
  });

  it("gives nothing for what's still in brackets", () => {
    const open = scoreHook("This [tool] cost me [how much].");
    expect(check(open, "number").earned).toBe(0);
    expect(check(open, "named-thing").earned).toBe(0);
    expect(total("This invoicing app cost me £400.")).toBeGreaterThan(open.total + 20);
    expect(lineTotals(scoreHook("[your hook]"))).toEqual([0, 0, 0, 0, 0]);
  });

  it("scores somebody else's hook on plain speech, and says so", () => {
    const voice = scoreHook("I let an app run five client calls.").lines.find((line) => line.id === "voice")!;
    expect(voice.checks.find((item) => item.id === "phrase")!.note).toMatch(/no voice to compare with/i);
    expect(voice.earned).toBeGreaterThan(5);
    expect(total("Unlock seamless productivity with cutting-edge AI")).toBeLessThan(40);
  });

  it("knows a creator's own phrase from somebody else's", () => {
    const line = "Okay, so this planner says it writes your week.";
    expect(check(scoreHook(line, maya.voice), "phrase").earned).toBe(5);
    expect(check(scoreHook(line, ines.voice), "phrase").earned).toBe(0);
  });

  it("doesn't pretend to read other languages", () => {
    const spanish = scoreHook(HARD_TEXTS.spanish!, maya.voice);
    for (const item of spanish.lines.flatMap((line) => line.checks)) expect(item.note).toContain("only reads English");
  });
});

describe("formulas", () => {
  it("always answers with one from the list", () => {
    const known = HOOK_FORMULAS.map((formula) => formula.id as string);
    for (const text of [...TABLE.map((row) => row[2]), ...Object.values(HARD_TEXTS)]) expect(known).toContain(classifyHook(text));
  });
});

const report = (name: string, variant: number, candidates: string[] = []) => {
  const { voice, brief } = EVERYONE[name]!;
  return rankHooks({ voice, brief, candidates, variant });
};
const drafts = (name: string, variant: number) => report(name, variant).hooks.map((hook) => hook.text);

describe("ranking", () => {
  it.each(CASES)("%s, take %i: three drafts, three formulas, best first", (name, variant) => {
    const { hooks } = report(name, variant);
    expect(hooks).toHaveLength(3);
    expect(new Set(hooks.map((hook) => hook.formula)).size).toBe(3);
    expect(hooks.map((hook) => hook.rank)).toEqual([1, 2, 3]);
    expect([...hooks].sort((a, b) => b.score.total - a.score.total).map((hook) => hook.id)).toEqual(hooks.map((hook) => hook.id));
    for (const hook of hooks) {
      expect(hook.score).toEqual(scoreHook(hook.text, EVERYONE[name]!.voice));
      expect(hook.words).toBe(countWords(hook.text));
      expect(hook.words).toBeLessThanOrEqual(19);
    }
  });

  it.each(CASES)("%s, take %i: only says what the brief says", (name, variant) => {
    const { voice, brief, said } = EVERYONE[name]!;
    const known = new Set(numbersIn(`${said} ${Object.values(brief).join(" ")}`));
    for (const text of drafts(name, variant)) {
      for (const number of numbersIn(text)) expect(known).toContain(number);
      expect(findTells(text, voice)).toEqual([]);
      expect(text).not.toMatch(/undefined|null|\?\?|\.\.| {2}/);
      expect(text).toMatch(/^[\p{Lu}\d["£$€]/u);
    }
  });

  it("puts the creator's own lines through the same scorer", () => {
    const { hooks } = report("maya", 0, ["This AI tool will completely change how you plan content", "  "]);
    expect(hooks).toHaveLength(4);
    expect(hooks.at(-1)).toMatchObject({ origin: "yours", rank: 4, score: { total: 48 } });
    const mine = "Would you post the same tip 11 times? This AI planner would.";
    expect(report("maya", 0, [mine]).hooks[0]).toMatchObject({ origin: "yours", text: mine });
    expect(report("maya", 0, [mine]).verdict).toMatch(/^Yours wins because/);
  });

  it("explains the winner and offers one change worth making", () => {
    const { hooks, verdict } = report("maya", 0, ["This AI tool will completely change how you plan content"]);
    expect(verdict).toMatch(/^The top one wins because .+\.$/);
    const { fix, score } = hooks.at(-1)!;
    const better = /"(.+)" That's worth (\d+) more\.$/.exec(fix!)!;
    expect(scoreHook(better[1]!, maya.voice).total - score.total).toBe(Number(better[2]));
  });

  it("brings new hooks with every take", () => {
    for (const name of ["maya", "tomas", "ines", "bex"]) {
      const [first, second, third] = TAKES.map((variant) => drafts(name, variant));
      const winners = new Set([first![0], second![0], third![0]]);
      expect(winners.size).toBe(3);
      expect(first!.filter((text) => second!.includes(text))).toEqual([]);
    }
  });

  it("keeps the opener for one hook, and nobody borrows Maya's", () => {
    for (const variant of TAKES) {
      expect(drafts("maya", variant).filter((text) => text.startsWith("Okay, so"))).toHaveLength(1);
      expect(drafts("tomas", variant).filter((text) => text.startsWith("Listen."))).toHaveLength(1);
      for (const name of ["tomas", "ines", "bex", "thin"]) expect(drafts(name, variant).join(" ")).not.toMatch(/okay, so|here's the thing|fact or hype/i);
    }
  });

  it("writes Ines's out in full", () => {
    for (const variant of TAKES) expect(drafts("ines", variant).join(" ")).not.toMatch(/\p{L}'(?:s|re|ll|t|ve|d)\b/u);
  });

  it("says what's missing when there's nothing to go on", () => {
    const { hooks, verdict } = report("thin", 0);
    expect(verdict).toMatch(/no topic in your brief yet/i);
    for (const hook of hooks) {
      expect(findSlots(hook.text).length).toBeGreaterThan(0);
      expect(hook.fix).toMatch(/^Fill in \[/);
    }
    expect(rankHooks({ voice: thin.voice, brief: { topic: HARD_TEXTS.html! } }).verdict).toMatch(/couldn't make a sentence out of your topic/i);
    expect(rankHooks({ voice: thin.voice, brief: { topic: HARD_TEXTS.spanish! } }).verdict).toMatch(/only write in English/i);
  });

  it.each([
    "sourdough",
    "growing potatoes in a bag",
    "whether melatonin helps",
    "how to fix a leaky tap",
    "why your bread is flat",
    "Stop buying meal kits.",
    "the first draft is always bad",
    "5 mistakes first-time buyers make",
    "getting out of debt",
    "my morning routine",
    "Can you freeze rice?",
    "HOW TO LOSE WEIGHT FAST",
  ])("works from a topic alone: %s", (topic) => {
    const word = fold(topic).split(" ").at(-1)!.slice(0, 4);
    for (const { voice } of Object.values(EVERYONE)) {
      const { hooks } = rankHooks({ voice, brief: { topic } });
      expect(new Set(hooks.map((hook) => hook.formula)).size).toBe(3);
      // A list of five needs the number behind it, so that one can wait to be filled in.
      if (!/^\d/.test(topic)) expect(findSlots(hooks[0]!.text)).toEqual([]);
      expect(fold(hooks[0]!.text)).toContain(word);
      for (const hook of hooks) expect(findTells(hook.text, voice)).toEqual([]);
    }
  });

  it("doesn't call out one creator's audience on another subject", () => {
    for (const { voice } of [maya, ines, bex]) {
      const { hooks } = rankHooks({ voice, brief: { topic: "getting out of debt", claim: "you have to cut up your cards" } });
      expect(hooks.map((hook) => hook.text).join(" ")).not.toMatch(/if you (?:run a small|have been sleeping|'re a beginner)/i);
    }
  });

  it.each(Object.entries(HARD_TEXTS))("takes %s as a topic, a claim or a candidate", (_, text) => {
    for (const { voice } of Object.values(EVERYONE)) {
      const runs = [
        rankHooks({ voice, brief: { topic: text }, candidates: [text] }),
        rankHooks({ voice, brief: { topic: "bread", claim: text, did: text, found: text, stakes: text, takeaway: text } }),
      ];
      for (const { hooks, verdict } of runs) {
        expect(hooks.length).toBeGreaterThanOrEqual(3);
        expect(verdict.length).toBeGreaterThan(10);
        for (const hook of hooks.filter((item) => item.origin === "drafted")) expect(hook.text).not.toMatch(/undefined|<|\{|\?\?/);
      }
    }
  });

  it("never offers two of the same line, however many takes somebody asks for", () => {
    for (let variant = 3; variant < 9; variant++) {
      const texts = drafts("maya", variant);
      expect(new Set(texts.map((text) => fold(text).split(" ").slice(0, 6).join(" "))).size).toBe(3);
    }
  });

  it("gives the same answer every time, and as many as you ask for", () => {
    expect(report("maya", 1)).toEqual(report("maya", 1));
    for (const odd of [-1, Number.NaN, 1e12, 2.5]) expect(report("maya", odd).hooks).toHaveLength(3);
    expect(rankHooks({ voice: maya.voice, brief: maya.brief, count: 1 }).hooks).toHaveLength(1);
    expect(rankHooks({ voice: maya.voice, brief: maya.brief, count: 0 }).verdict).toMatch(/nothing to rank/i);
  });
});
