import { describe, expect, it } from "vitest";
import { planCarousel } from "@/lib/engine/skills/carousel";
import { findTells } from "@/lib/engine/skills/humanizer";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { countWords, findSlots, fold, sentences } from "@/lib/engine/text";
import type { CarouselPlan, CarouselSlide, ContentBrief, VoiceProfile } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures/maya";
import { BEX, HARD_TEXTS, INES, THIN, TOMAS } from "../fixtures/voices";

const VOICES = {
  maya: cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts }),
  tomas: cloneVoice(TOMAS.input),
  ines: cloneVoice(INES.input),
  bex: cloneVoice(BEX.input),
  thin: cloneVoice(THIN.input),
};
type Name = keyof typeof VOICES;

const FULL: ContentBrief = {
  topic: "getting rid of slugs without pellets",
  claim: "you need pellets",
  did: "I put a plank down and turned it over every morning for a week",
  found: "I moved 34 slugs to the compost",
  stakes: "pellets are bad for the hedgehogs",
  takeaway: "check under it before breakfast",
};

const BRIEFS: [name: string, voice: Name, brief: ContentBrief][] = [
  ["maya's planner", "maya", MAYA.brief],
  ["a notetaker", "maya", { topic: "an AI notetaker", claim: "it writes the minutes for you", did: "I gave it five of my own calls", found: "two of them had a deadline that nobody said out loud", stakes: "your boss is going to read those minutes", takeaway: "Use it for the draft and check every date" }],
  ["tomas's chicken", "tomas", TOMAS.brief],
  ["burnt garlic", "tomas", { topic: "how to stop burning garlic", claim: "garlic goes in first", takeaway: "put it in last, for thirty seconds" }],
  ["ines's gummies", "ines", INES.brief],
  ["blue light glasses", "ines", { topic: "blue light glasses", claim: "they fix your sleep", found: "the evidence is thin", takeaway: "Spend the money on curtains" }],
  ["bex's potatoes, topic only", "bex", BEX.brief],
  ["slugs", "bex", FULL],
  ["nothing at all", "thin", THIN.brief],
  ["a house viewing", "thin", { topic: "what I check before I list a house", takeaway: "look at the roof, the boiler and the damp before anything else", stakes: "a bad survey can knock ten grand off the price" }],
];
const COUNTS = [5, 6, 7, 8, 9, 10];
const TAKES = [0, 1, 2];

interface Case {
  plan: CarouselPlan;
  voice: VoiceProfile;
  name: Name;
  brief: ContentBrief;
  slides: number;
  where: string;
}

const CASES: Case[] = BRIEFS.flatMap(([title, name, brief]) =>
  COUNTS.flatMap((slides) =>
    TAKES.map((variant) => ({ plan: planCarousel({ voice: VOICES[name], brief, slides, variant }), voice: VOICES[name], name, brief, slides, where: `${title}, ${slides} slides, take ${variant}` })),
  ),
);
const words = ({ headline, body, visual, swipeReason }: CarouselSlide) => [headline, body, visual, swipeReason].filter(Boolean);
const all = (plan: CarouselPlan) => [...plan.slides.flatMap(words), plan.caption];

describe("the shape of a carousel", () => {
  it("has exactly the slides asked for, numbered, from a hook to one ask", () => {
    for (const { plan, slides, where } of CASES) {
      expect(plan.slides.map((slide) => slide.number), where).toEqual(Array.from({ length: slides }, (_, at) => at + 1));
      expect(plan.slides[0]!.role, where).toBe("hook");
      expect(plan.slides.filter((slide) => slide.role === "hook"), where).toHaveLength(1);
      expect(plan.slides.at(-1)!.role, where).toBe("cta");
      expect(plan.slides.filter((slide) => slide.role === "cta"), where).toHaveLength(1);
    }
  });

  it.each([
    [1, 5],
    [40, 10],
    [6.6, 7],
    [NaN, 7],
  ])("turns %s slides into %s", (asked, given) => {
    expect(planCarousel({ voice: VOICES.maya, brief: MAYA.brief, slides: asked }).slides).toHaveLength(given);
  });

  it("keeps every slide short enough to read on a phone", () => {
    for (const { plan, where } of CASES) {
      for (const { headline, body } of plan.slides) {
        expect(headline.trim(), where).not.toBe("");
        expect(countWords(headline), `${where} -> ${headline}`).toBeLessThanOrEqual(8);
        expect(countWords(body), `${where} -> ${body}`).toBeLessThanOrEqual(30);
      }
    }
  });

  it("says something new on every slide", () => {
    for (const { plan, where } of CASES) {
      const headlines = plan.slides.map((slide) => fold(slide.headline));
      expect(new Set(headlines).size, `${where}: ${headlines.join(" / ")}`).toBe(headlines.length);
      const said = plan.slides.filter((slide) => slide.role !== "recap").flatMap((slide) => sentences(slide.body).map((line) => fold(line.text))).filter((line) => line.split(" ").length > 4);
      expect(new Set(said).size, `${where}: ${said.join(" / ")}`).toBe(said.length);
    }
  });

  it("gives every slide a picture of its own that one person can make", () => {
    for (const { plan, where } of CASES) {
      const pictures = plan.slides.map((slide) => slide.visual);
      expect(new Set(pictures).size, `${where}: ${pictures.join(" / ")}`).toBe(pictures.length);
      for (const picture of pictures) {
        expect(picture.length, where).toBeGreaterThan(10);
        expect(picture, where).not.toMatch(/\b(?:drone|actors?|studio|animation|3d|stock (?:photo|image)|hire)\b/i);
      }
    }
  });

  it("gives a different reason to swipe on every slide but the last", () => {
    for (const { plan, where } of CASES) {
      const reasons = plan.slides.map((slide) => slide.swipeReason);
      expect(reasons.at(-1), where).toBe("");
      const given = reasons.slice(0, -1);
      expect(given.every((reason) => reason.length > 8), `${where}: ${given.join(" / ")}`).toBe(true);
      expect(new Set(given).size, `${where}: ${given.join(" / ")}`).toBe(given.length);
      for (const reason of given) expect(reason, where).not.toMatch(/^swipe\b|keep swiping|swipe (?:for more|to find out)/i);
    }
  });

  it("sums up from six slides on, in the words of the slides before", () => {
    for (const { plan, slides, where } of CASES) {
      const recap = plan.slides.find((slide) => slide.role === "recap");
      if (slides === 5) expect(recap, where).toBeUndefined();
      if (recap) {
        expect(recap.number, where).toBe(slides - 1);
        expect(recap.body.split("\n").length, where).toBeGreaterThanOrEqual(2);
      }
    }
  });
});

describe("what it says", () => {
  it("opens on the hook that was picked, word for word", () => {
    const hook = "I counted 34 slugs before breakfast";
    for (const variant of TAKES) {
      const [cover] = planCarousel({ voice: VOICES.bex, brief: FULL, slides: 7, hook, variant }).slides;
      expect(fold(`${cover!.headline} ${cover!.body}`)).toContain(fold(hook));
    }
  });

  it("uses what they found, and what to do about it", () => {
    for (const variant of TAKES) {
      const text = all(planCarousel({ voice: VOICES.bex, brief: FULL, slides: 7, variant })).join("\n");
      expect(text).toMatch(/34 slugs/i);
      expect(text).toMatch(/check under it/i);
    }
  });

  it("never uses a number the creator didn't give it", () => {
    const digits = (text: string) => text.match(/\d+/g) ?? [];
    const SPELLED = /\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|hundred|thousand)\b/gi;
    for (const { plan, voice, brief, where } of CASES) {
      const source = `${JSON.stringify(brief)} ${JSON.stringify(voice)}`;
      const known = new Set(digits(source));
      for (const { headline, body } of plan.slides) {
        expect(digits(`${headline} ${body}`).filter((number) => !known.has(number)), `${where} -> ${headline} / ${body}`).toEqual([]);
      }
      const spelled = plan.slides.flatMap(({ headline, body }) => `${headline} ${body}`.match(SPELLED) ?? []).map((word) => word.toLowerCase());
      const inSource = new Set((source.match(SPELLED) ?? []).map((word) => word.toLowerCase()));
      const VALUE: Record<string, string> = { two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12", twenty: "20", thirty: "30", forty: "40", fifty: "50" };
      expect(spelled.filter((word) => !inSource.has(word) && !known.has(VALUE[word] ?? "")), where).toEqual([]);
    }
  });

  it("asks for what's missing instead of making it up", () => {
    const { slides } = planCarousel({ voice: VOICES.bex, brief: BEX.brief, slides: 7 });
    const gaps = slides.flatMap((slide) => findSlots(`${slide.headline} ${slide.body}`).map((slot) => slot.label));
    expect(gaps.length).toBeGreaterThanOrEqual(3);
    for (const label of gaps) {
      expect(label).toBe(label.toLowerCase());
      expect(label.split(" ").length).toBeGreaterThan(1);
    }
  });

  it("says so when fewer slides would be stronger", () => {
    expect(planCarousel({ voice: VOICES.bex, brief: BEX.brief, slides: 10 }).notes.join(" ")).toMatch(/thin for 10 slides/);
    expect(planCarousel({ voice: VOICES.bex, brief: FULL, slides: 6 }).notes.join(" ")).not.toMatch(/\bthin\b/);
  });

  it("has a caption with something to say and one ask", () => {
    for (const { plan, where } of CASES) {
      const paragraphs = plan.caption.split(/\n\n+/);
      expect(paragraphs.length, `${where}: ${plan.caption}`).toBeGreaterThanOrEqual(2);
      const asks = plan.caption.match(/\b(?:save this|send this|tell me|comment\b|follow\b|link in|dm me|share this)/gi) ?? [];
      expect(asks.length, `${where}: ${plan.caption}`).toBeLessThanOrEqual(1);
      expect(plan.caption.match(/#\w+/g)?.length ?? 0, where).toBeLessThanOrEqual(5);
    }
  });

  it("has no stock phrases anywhere", () => {
    for (const { plan, voice, where } of CASES) {
      for (const text of [...all(plan), ...plan.notes]) expect(findTells(text, voice).map((flag) => flag.text), `${where} -> ${text}`).toEqual([]);
    }
  });

  it("keeps Maya's phrases to Maya", () => {
    for (const { plan, name, where } of CASES) {
      if (name !== "maya") for (const text of all(plan)) expect(text, where).not.toMatch(/okay, so|here's the thing|fact or hype|\bhype\b/i);
    }
  });
});

describe("another take", () => {
  it("tells it another way, not with one word changed", () => {
    for (const [title, name, brief] of BRIEFS) {
      const [first, second, third] = TAKES.map((variant) => planCarousel({ voice: VOICES[name], brief, slides: 7, variant }));
      const middle = (plan: CarouselPlan) => plan.slides.slice(1, -1).map((slide) => fold(slide.headline));
      for (const [a, b] of [[first!, second!], [second!, third!], [first!, third!]] as const) {
        const kept = middle(a).filter((headline) => middle(b).includes(headline));
        expect(kept.length, `${title}: ${kept.join(" / ")}`).toBeLessThanOrEqual(3);
        expect(a.slides.at(-1)!.headline === b.slides.at(-1)!.headline && kept.length === middle(a).length, title).toBe(false);
      }
    }
  });

  it("puts a different cover on it when there's another good line to use", () => {
    for (const [name, brief] of [["maya", MAYA.brief], ["tomas", TOMAS.brief], ["bex", BEX.brief]] as const) {
      const covers = TAKES.map((variant) => planCarousel({ voice: VOICES[name], brief, slides: 7, variant }).slides[0]!);
      expect(new Set(covers.map((cover) => cover.headline)).size, `${name}: ${covers.map((cover) => cover.headline).join(" / ")}`).toBe(3);
      for (const { headline, body } of covers) expect(findSlots(`${headline} ${body}`), name).toEqual([]);
    }
  });

  it("is the same every time for the same take", () => {
    expect(planCarousel({ voice: VOICES.ines, brief: INES.brief, slides: 8, variant: 1 })).toEqual(planCarousel({ voice: VOICES.ines, brief: INES.brief, slides: 8, variant: 1 }));
  });
});

describe("whatever gets pasted in", () => {
  it.each(Object.entries(HARD_TEXTS))("copes with %s everywhere", (_, text) => {
    const odd = cloneVoice({ creator: { name: text, handle: text }, transcripts: [{ id: "odd", title: text, text }] });
    const everywhere: ContentBrief = { topic: text, claim: text, did: text, found: text, stakes: text, takeaway: text };
    for (const voice of [VOICES.maya, VOICES.ines, odd]) {
      for (const slides of [5, 8, 10]) {
        for (const plan of [planCarousel({ voice, brief: everywhere, slides }), planCarousel({ voice, brief: { topic: "making soup", takeaway: text }, slides, hook: text, variant: 1 })]) {
          expect(plan.slides).toHaveLength(slides);
          for (const slide of plan.slides) {
            expect(countWords(slide.headline), slide.headline).toBeLessThanOrEqual(8);
            expect(countWords(slide.body), slide.body).toBeLessThanOrEqual(30);
            expect(slide.headline.trim()).not.toBe("");
          }
        }
      }
    }
  });
});
