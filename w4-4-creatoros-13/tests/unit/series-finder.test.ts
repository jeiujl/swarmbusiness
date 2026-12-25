import { describe, expect, it } from "vitest";
import { NICHES } from "@/lib/engine/lexicons/niches";
import { readNumber } from "@/lib/engine/lexicons/numbers";
import { SERIES_FORMATS } from "@/lib/engine/rubrics";
import { findTells } from "@/lib/engine/skills/humanizer";
import { findSeries } from "@/lib/engine/skills/series-finder";
import { subjectsFor } from "@/lib/engine/skills/series-finder/subjects";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { countWords, fold } from "@/lib/engine/text";
import type { CompetitorPost, SeriesIdea, Transcript, VoiceInput, VoiceProfile } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures/maya";
import { HARD_TEXTS, TEST_VOICES } from "../fixtures/voices";

/** Restores old chairs. Her trade isn't in the niche lexicon. */
const NOOR: VoiceInput = {
  creator: { name: "Noor", handle: "noor.demo" },
  transcripts: [
    "Right then. This one came out of a skip, in the rain. Let's see what she's hiding. The webbing's gone. The springs are fine. So, new webbing, old springs, because those springs have outlived the firm that made them. And there it is. Sit down carefully.",
    "Right then. Velvet for this chair is four hundred quid. This is a curtain. Twelve quid, charity shop, already lined. Let's see what she's hiding. Straw. Actual straw, so she's a good bit older than I was told. And there it is. Twelve quid. Sit down carefully.",
    "Right then. People ask me why their staple job sags. You did the corners first. Everybody does. I did it backwards for two years and nobody said a word, so I'm saying it. Pull it snug, not tight. And there it is. Corners last. Sit down carefully.",
  ].map((text, index) => ({ id: `noor-${index + 1}`, title: "", text })),
};

/** No catchphrases at all, and a subject nobody wrote a list for. */
const LOCKSMITH: VoiceInput = {
  creator: { name: "Ada", handle: "ada.demo" },
  transcripts: [
    "Got a call at midnight. The key had snapped in the lock. She'd tried pliers. You push the broken bit further in, and now the cylinder's scrap. A decent locksmith won't reach for the drill first.",
    "This lock costs six pounds. That lock costs sixty. I opened both with the same pick. What you're paying for is the bolt, not the badge. The bolt is the part nobody looks at.",
    "Your front door has a spare key under the plant pot. The burglar has also seen a plant pot. Move the key. Then look at the bolt.",
  ].map((text, index) => ({ id: `ada-${index + 1}`, title: "", text })),
};

const INPUTS: Record<string, VoiceInput> = {
  maya: { creator: MAYA.creator, transcripts: MAYA.transcripts },
  tomas: TEST_VOICES.TOMAS.input,
  ines: TEST_VOICES.INES.input,
  bex: TEST_VOICES.BEX.input,
  thin: TEST_VOICES.THIN.input,
  noor: NOOR,
  locksmith: LOCKSMITH,
};
const VOICES: Record<string, VoiceProfile> = Object.fromEntries(Object.entries(INPUTS).map(([name, input]) => [name, cloneVoice(input)]));
const TAKES = [0, 1, 2];
const CASES = Object.keys(INPUTS).flatMap((name) => TAKES.map((variant) => [name, variant] as const));

const series = (name: string, variant = 0, competitorPosts: readonly CompetitorPost[] = MAYA.competitorPosts) =>
  findSeries({ voice: VOICES[name]!, transcripts: INPUTS[name]!.transcripts, competitorPosts: [...competitorPosts], variant });
const named = (ideas: readonly SeriesIdea[], name: string) => ideas.find((idea) => idea.name === name);
const written = (idea: SeriesIdea) => [idea.name, idea.premise, idea.hook, ...idea.recipe, ...idea.episodes].join("\n");

function numbersIn(text: string): number[] {
  const all = text.toLowerCase().replace(/[£$€]/g, " ").split(/\s+/).map((word) => word.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""));
  return all.flatMap((_, at) => readNumber(all, at)?.value ?? []).filter((value) => value !== 1);
}

describe("starting from what they already repeat", () => {
  it("turns Maya's verdict question into the show it already is", () => {
    const { niche, ideas } = series("maya");
    const best = ideas[0]!;
    expect(niche).toBe("AI tools");
    expect(best).toMatchObject({ name: "Fact or Hype?", format: "verdict" });
    expect(best.evidence).toHaveLength(3);
    for (const quote of best.evidence) expect(quote).toMatch(/fact or hype\?/i);
    expect(best.recipe.join(" ")).toMatch(/claim.*test.*verdict/i);
    expect(best.recipe.join(" ")).toContain('"Fact or hype?"');
    expect(best.hook).toMatch(/^Okay, so this .+ says it /);
    expect(best.rationale).toContain("in all 3 transcripts");
  });

  it("finds hers in the words, not in the code", () => {
    const swapped = MAYA.transcripts.map((item) => ({ ...item, text: item.text.replace(/fact or hype\?/gi, "Keep or bin?") }));
    const voice = cloneVoice({ creator: MAYA.creator, transcripts: swapped });
    const { ideas } = findSeries({ voice, transcripts: swapped });
    expect(ideas[0]!.name).toBe("Keep or Bin?");
    expect(JSON.stringify(ideas)).not.toMatch(/fact or hype/i);
  });

  it("gives Tomas shows that could only be his", () => {
    const { ideas } = series("tomas");
    expect(ideas.map((idea) => idea.name)).toEqual(expect.arrayContaining(["Here's What We're Doing", "That's Dinner"]));
    expect(named(ideas, "That's Dinner")!.hook).toMatch(/That's dinner\.$/);
    expect(ideas.some((idea) => /packet is wrong|walked off once/i.test(idea.name))).toBe(true);
  });

  it("hears Ines's patients and Bex's followers asking", () => {
    expect(named(series("ines").ideas, "I Am Often Asked")).toMatchObject({ format: "answer-a-comment" });
    expect(named(series("bex").ideas, "Everyone Keeps Asking")!.evidence[0]).toBe("so everyone keeps asking me why their tomatoes are splitting");
  });

  it("gives a plain name to somebody without a catchphrase", () => {
    const { ideas } = series("locksmith");
    expect(ideas.length).toBeGreaterThanOrEqual(3);
    expect(named(ideas, "Ask Ada")).toBeDefined();
    expect(ideas[0]!.rationale).toMatch(/don't know your subject well/);
    expect(ideas.flatMap((idea) => idea.episodes).join(" ")).toMatch(/lock|bolt|key/);
  });

  it("knows a trade the niche list has never heard of", () => {
    const { niche, ideas } = series("noor");
    expect(niche).toBe("old furniture");
    expect(ideas.map((idea) => idea.name)).toEqual(expect.arrayContaining(["And There It Is", "What She's Hiding", "Ask Noor"]));
  });
});

describe("every idea", () => {
  it.each(CASES)("%s, take %i: enough to film, best fit first", (name, variant) => {
    const { ideas } = series(name, variant);
    expect(ideas.length).toBeGreaterThanOrEqual(3);
    expect(ideas.length).toBeLessThanOrEqual(5);
    expect(ideas.map((idea) => idea.fit)).toEqual(ideas.map((idea) => idea.fit).sort((a, b) => b - a));

    const formats = ideas.map((idea) => idea.format);
    expect(new Set(formats).size).toBe(formats.length);
    for (const format of formats) expect(SERIES_FORMATS.map((item) => item.id as string)).toContain(format);
    expect(new Set(ideas.map((idea) => fold(idea.name))).size).toBe(ideas.length);
    expect(new Set(ideas.map((idea) => fold(idea.hook).split(" ").slice(0, 2).join(" "))).size).toBe(ideas.length);

    const episodes = ideas.flatMap((idea) => idea.episodes.map(fold));
    expect(new Set(episodes).size).toBe(episodes.length);
    for (const idea of ideas) {
      expect(idea.episodes.length).toBeGreaterThanOrEqual(6);
      expect(idea.recipe.length).toBeGreaterThanOrEqual(3);
      expect(idea.fit).toBeGreaterThan(0);
      expect(idea.fit).toBeLessThanOrEqual(100);
      expect(idea.cadence.length).toBeGreaterThan(0);
      expect(countWords(idea.hook)).toBeLessThanOrEqual(20);
    }
  });

  it.each(CASES)("%s, take %i: every quote is in a transcript, word for word", (name, variant) => {
    const texts = INPUTS[name]!.transcripts.map((item) => item.text);
    for (const idea of series(name, variant).ideas) {
      expect(idea.evidence.length).toBeGreaterThan(0);
      for (const quote of idea.evidence) expect(texts.some((text) => text.includes(quote))).toBe(true);
      const quoted = idea.evidence[0]!.slice(0, 20).replace(/"/g, "'");
      const phrase = /"([^"]{4,}?)[.?]?"/.exec(idea.rationale)![1]!;
      expect(idea.rationale.includes(quoted) || texts.some((text) => fold(text).includes(fold(phrase)))).toBe(true);
    }
  });

  it.each(CASES)("%s, take %i: no tells, no made-up numbers, no borrowed phrases", (name, variant) => {
    const known = new Set(numbersIn(INPUTS[name]!.transcripts.map((item) => item.text).join(" ")));
    for (const idea of series(name, variant).ideas) {
      const text = written(idea);
      expect(findTells(text, VOICES[name])).toEqual([]);
      expect(findTells(idea.rationale.replace(/"[^"]*"/g, "that"), VOICES[name])).toEqual([]);
      expect(text).not.toMatch(/undefined|null|\?\?|\.\.| {2}/);
      for (const number of numbersIn(text)) expect(known).toContain(number);
      if (name !== "maya") expect(text).not.toMatch(/okay, so|here's the thing|fact or hype/i);
      if (name !== "tomas") expect(text).not.toMatch(/that's dinner|what we're doing/i);
    }
  });

  it("never proposes an episode they've already made, or one that knows how it ends", () => {
    const titles = Object.keys(INPUTS).flatMap((name) => series(name).ideas.flatMap((idea) => idea.episodes));
    for (const title of titles) expect(title).not.toMatch(/\b(?:i (?:saved|made|lost|gained)|it worked|results?|works better)\b/i);
    const tomas = series("tomas").ideas.flatMap((idea) => idea.episodes).join(" ");
    expect(tomas).not.toMatch(/gnocchi|chickpea|onion skins/i);
    expect(series("bex").ideas.flatMap((idea) => idea.episodes).join(" ")).not.toMatch(/tomatoes split|slugs/i);
  });

  it("opens on the first episode", () => {
    const [best] = series("maya").ideas;
    expect(best!.episodes[0]).toBe("The app that writes your invoices");
    expect(best!.hook).toBe("Okay, so this app says it writes your invoices.");
    const dinner = named(series("tomas").ideas, "That's Dinner")!;
    expect(dinner.hook).toBe(`${dinner.episodes[0]}. That's dinner.`);
  });

  it("speaks to a stranger: the name and one sentence are enough", () => {
    for (const [name] of CASES) {
      for (const idea of series(name).ideas) {
        expect(idea.premise).toMatch(/^\p{Lu}.+\.$/u);
        expect(countWords(idea.premise)).toBeLessThanOrEqual(22);
        expect(idea.name).not.toMatch(/\b(?:tips|hacks|monday|tuesday|wednesday|thursday|friday)\b/i);
      }
    }
  });
});

describe("fit", () => {
  /** The published sum: evidence, legs, sounds like them, asked for, effort. */
  const byHand = (parts: number[]) => parts.reduce((sum, part) => sum + part, 0);

  it("is the sum in the skill's own guide", () => {
    const [verdict] = series("maya").ideas;
    expect(verdict!.fit).toBe(byHand([30, 25, 15, 8, 10]));
    expect(named(series("ines").ideas, "I Am Often Asked")!.fit).toBe(byHand([10, 25, 15, 15, 15]));
    expect(named(series("noor").ideas, "What She's Hiding")!.fit).toBe(byHand([20, 25, 15, 0, 5]));
  });
});

describe("the neighbours", () => {
  const post = (text: string, index: number): CompetitorPost => ({ id: `p${index}`, account: "someone", kind: "caption", text });
  const MYTHS = ["3 sleep myths, busted", "The biggest myth about naps", "Sleep myths your doctor believes"].map(post);

  it("says what sets the best idea apart", () => {
    expect(series("maya").ideas[0]!.rationale).toContain("None of the 4 posts you pasted from others shows a test.");
    expect(series("maya", 0, []).ideas[0]!.rationale).not.toMatch(/posts you pasted/);
  });

  it("drops a plain format they've already worn out", () => {
    const { creator, transcripts } = TEST_VOICES.THIN.input;
    const texts = [...transcripts, { id: "t2", title: "", text: "Look at the roof first. Then ring the surveyor. A buyer will find the damp before you do." }];
    const voice = cloneVoice({ creator, transcripts: texts });
    const formats = (posts: CompetitorPost[]) => findSeries({ voice, transcripts: texts, competitorPosts: posts }).ideas.map((idea) => idea.format);
    expect(formats([])).toContain("myth");
    expect(formats(["3 property myths", "The biggest myth in property", "Mortgage myths, busted"].map(post))).not.toContain("myth");
  });

  it("keeps a show that's the creator's own, whatever the neighbours do", () => {
    expect(series("ines", 0, MYTHS).ideas.map((idea) => idea.name)).toContain("A Widespread Belief");
  });
});

describe("another take", () => {
  it("keeps the best idea and brings different episodes and company", () => {
    for (const name of ["maya", "tomas", "ines", "bex", "thin"]) {
      const [first, second] = [series(name, 0).ideas, series(name, 1).ideas];
      expect(second[0]!.name).toBe(first[0]!.name);
      expect(second[0]!.episodes[0]).not.toBe(first[0]!.episodes[0]);
      expect(second.map((idea) => idea.hook)).not.toEqual(first.map((idea) => idea.hook));
    }
  });

  it("gives the same answer to the same question", () => {
    expect(series("tomas", 1)).toEqual(series("tomas", 1));
    for (const odd of [-1, Number.NaN, 1e12, 2.5]) expect(series("maya", odd).ideas.length).toBeGreaterThanOrEqual(3);
  });
});

describe("the subject bank", () => {
  const labels = [...new Set(NICHES.flatMap((niche) => [niche.label, ...niche.angles.map((angle) => angle.label)]))];

  it("covers every niche the studio can recognise, without a number nobody counted", () => {
    for (const label of labels) {
      const subjects = subjectsFor(label);
      expect(subjects, label).not.toBeNull();
      for (const list of Object.values(subjects!)) {
        expect(new Set(list).size, label).toBe(list.length);
        expect(list.length, label).toBeGreaterThanOrEqual(8);
        for (const subject of list) {
          expect(numbersIn(subject), subject).toEqual([]);
          expect(countWords(subject), subject).toBeLessThanOrEqual(13);
          expect(findTells(subject), subject).toEqual([]);
        }
      }
    }
  });
});

describe("anything at all", () => {
  it("copes with hard text as transcripts and as competitor posts", () => {
    for (const [key, text] of Object.entries(HARD_TEXTS)) {
      const transcripts: Transcript[] = ["a", "b"].map((id) => ({ id, title: text.slice(0, 40), text }));
      const voice = cloneVoice({ creator: { name: "", handle: "" }, transcripts });
      const { ideas } = findSeries({ voice, transcripts, competitorPosts: [{ id: "p", account: "x", kind: "caption", text }] });
      for (const idea of ideas) {
        expect(written(idea), key).not.toMatch(/undefined|<|\{/);
        for (const quote of idea.evidence) expect(text.includes(quote), key).toBe(true);
      }
    }
  });

  it("has nothing to propose without anything said", () => {
    expect(findSeries({ voice: VOICES.maya!, transcripts: [] }).ideas).toEqual([]);
    expect(findSeries({ voice: VOICES.thin!, transcripts: [{ id: "x", title: "", text: "hi" }] }).ideas).toEqual([]);
  });
});
