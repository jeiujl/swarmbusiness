import { describe, expect, it } from "vitest";
import { HOOK_FORMULAS, POST_FORMATS } from "@/lib/engine/rubrics";
import { findTells } from "@/lib/engine/skills/humanizer";
import { figuresOf } from "@/lib/engine/skills/retention/script";
import { tearDown } from "@/lib/engine/skills/teardown";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { findSlots, sum } from "@/lib/engine/text";
import type { CompetitorPost, TeardownReport } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures";
import { BEX, HARD_TEXTS, INES, THIN, TOMAS } from "../fixtures/voices";

const maya = cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts });
const post = (id: string, text: string, kind: CompetitorPost["kind"] = "caption"): CompetitorPost => ({ id, account: `${id}.demo`, kind, text });

const DINNERS = [
  post("plates", "5 dinners I make on repeat 🍝\n\n1. Creamy tuscan chicken\n2. One pot chilli mac\n3. Honey garlic salmon\n4. Sheet pan fajitas\n5. Butter chicken\n\nSave for later and follow for more easy recipes!"),
  post("pasta", "The ONLY pasta recipe you will ever need. Trust me. My kids are obsessed. Comment PASTA and I'll DM you the recipe 💌"),
  post("prep", "This meal prep changed my life. 45g of protein, 10 minutes, zero effort. You're wasting your Sundays if you're not doing this. Full recipe in my bio."),
  post("beans", "What's your go to dinner when you can't be bothered? Mine is beans on toast with way too much cheese. No shame. Tell me yours, I need ideas for this week.", "transcript"),
];
const HONEST = [
  post("olivia", "I tested Fathom, Otter and Fireflies on the same client call. Fireflies made up a date. Otter missed two names. Fathom got it right and it's $19 a month. If you run a studio, start there. If you're on your own, skip it and take notes. Which one are you using?"),
  post("sam", "I tried Notion's calendar for a month and went back to paper. It took longer to plan than to do. Not for you if you like a pen. What do you plan with?"),
];

const report = tearDown({ posts: MAYA.competitorPosts, voice: maya });
const byAccount = (name: string) => report.posts.find((item) => item.account.startsWith(name))!;

describe("one post at a time", () => {
  it("reads the hook past a tap on the shoulder", () => {
    expect(byAccount("promptpilot").hook).toBe("STOP scrolling. These 7 AI tools will replace your entire team this year.");
    expect(byAccount("ai.with.theo").hook).toBe("Chatbots are dead.");
  });

  it("takes an emoji for a full stop, the way captions do", () => {
    expect(byAccount("futureproof").hook).toBe("This AI feels illegal to know");
  });

  it("says what kind of post it is", () => {
    expect(report.posts.map((item) => item.format)).toEqual(["comment-bait", "promo", "comment-bait", "hot-take"]);
    expect(tearDown({ posts: DINNERS }).posts[0]!.format).toBe("listicle");
    expect(tearDown({ posts: HONEST }).posts[0]!.format).toBe("demo");
  });

  it("gives the shape in plain steps", () => {
    expect(byAccount("promptpilot").structure).toEqual(['Opens on "7 AI tools"', "Lists 7 things without naming one", "Trades the answer for a comment"]);
    expect(byAccount("the.lazy").structure).toContain("Lists 5 things without naming one");
    expect(tearDown({ posts: DINNERS }).posts[0]!.structure).toContain("Lists 5 things");
  });

  it("quotes the ask, and finds the machine-made phrase", () => {
    expect(byAccount("the.lazy").cta).toBe("Comment AUTO and I'll send you the links.");
    expect(tearDown({ posts: HONEST }).posts[0]!.cta).toBe("Which one are you using?");
    expect(byAccount("the.lazy").tells).toBeGreaterThan(0);
  });

  it("scores every hook, and the scores add up", () => {
    for (const { hookScore, formula, format } of report.posts) {
      expect(hookScore.total).toBe(sum(hookScore.lines.map((line) => line.earned)));
      expect(HOOK_FORMULAS.map((item) => item.id)).toContain(formula);
      expect(POST_FORMATS.map((item) => item.id)).toContain(format);
    }
  });
});

describe("what they share", () => {
  it("counts it, and quotes it from a real post", () => {
    const all = MAYA.competitorPosts.map((item) => item.text).join("\n");
    expect(report.patterns.length).toBeGreaterThan(3);
    for (const { count, of, example } of report.patterns) {
      expect(of).toBe(4);
      expect(count).toBeGreaterThanOrEqual(2);
      expect(count).toBeLessThanOrEqual(of);
      expect(all).toContain(example);
    }
    expect(report.patterns[0]).toMatchObject({ label: "Never says which tool", count: 4 });
  });

  it("doesn't call one post a pattern", () => {
    const { patterns, gaps } = tearDown({ posts: DINNERS.slice(0, 1) });
    expect(patterns).toEqual([]);
    expect(gaps[0]!.evidence).toContain("One post isn't a pattern");
  });

  it("credits posts that do it well", () => {
    const { patterns, gaps } = tearDown({ posts: HONEST, voice: maya });
    expect(patterns.map((item) => item.label)).toContain("Shows a test");
    expect(gaps.map((item) => item.title)).not.toEqual(expect.arrayContaining(["Say what went wrong"]));
    expect(gaps.map((item) => item.title)).not.toEqual(expect.arrayContaining(["Show the test"]));
  });
});

describe("what nobody does", () => {
  const ideas = ({ gaps }: TeardownReport) => gaps.map((gap) => gap.idea).join("\n");

  it("fills Maya's gaps with things Maya has done", () => {
    expect(ideas(report)).toContain("It took me nineteen more prompts to get a form that actually sends.");
    expect(ideas(report)).toContain("41 AI tools tested this year");
    expect(ideas(report)).toContain("Fact or hype?");
  });

  it("fills Tomas's with his, and never uses one fact twice", () => {
    const { gaps } = tearDown({ posts: DINNERS, voice: cloneVoice(TOMAS.input) });
    const text = gaps.map((gap) => gap.idea).join("\n");
    expect(text).toContain("I walked off once and we had toast for dinner.");
    expect(text).not.toMatch(/fact or hype|here's the thing|small business/i);
    expect(text.match(/curry for 4 pounds/g)).toHaveLength(1);
  });

  it("doesn't use a cook's facts to answer posts about software", () => {
    const text = ideas(tearDown({ posts: MAYA.competitorPosts, voice: cloneVoice(TOMAS.input) }));
    expect(text).toContain("If you're feeding a family");
    expect(text).not.toMatch(/stock cube|curry|toast/i);
  });

  it("never sends anybody off to try a claim on their own body", () => {
    const { gaps } = tearDown({ posts: [post("kyle", "Do these 3 moves and melt off belly fat in 14 days. Link in bio."), post("fran", "This supplement fixed my sleep overnight. Save this.")] });
    expect(gaps.find((gap) => gap.title === "Show the test")!.idea).toContain("look up what's known about it");
  });

  it("backs every gap with a count", () => {
    for (const { evidence } of report.gaps) expect(evidence).toMatch(/\b(?:4|1) of 4\b|None of the 4/);
  });

  it("leaves a gap to fill when there's no profile to draw on", () => {
    expect(findSlots(ideas(tearDown({ posts: MAYA.competitorPosts }))).length).toBeGreaterThan(1);
  });
});

describe("what to leave alone", () => {
  const text = report.doNotCopy.join("\n");

  it("names the lines and the tactics, and says why", () => {
    expect(text).toContain("This AI feels illegal to know");
    expect(text).toMatch(/Fear: .*already behind/);
    expect(text).toMatch(/Running out: .*before they start charging/);
    expect(text).toMatch(/comment.*by hand/);
    for (const line of report.doNotCopy) expect(line).toMatch(/\.$/);
  });
});

describe("staying honest", () => {
  const voices = [undefined, maya, ...[TOMAS, INES, BEX, THIN].map(({ input }) => cloneVoice(input))];
  const reports = voices.flatMap((voice) => [MAYA.competitorPosts, DINNERS, HONEST].map((posts) => ({ voice, posts, result: tearDown({ posts, voice }) })));

  it("never guesses how a post did", () => {
    for (const { result } of reports) {
      const said = [...result.gaps.flatMap((gap) => [gap.title, gap.evidence, gap.idea]), ...result.doNotCopy, ...result.patterns.map((item) => item.label)].join(" ");
      expect(said).not.toMatch(/\b(?:views?|reach|viral|perform\w*|engagement|algorithm|worked well|did well|popular)\b/i);
    }
  });

  it("makes up no numbers and writes nothing that sounds like a machine", () => {
    for (const { voice, posts, result } of reports) {
      const known = figuresOf([...posts.map((item) => item.text), ...(voice?.facts.flatMap((fact) => [fact.text, fact.quote]) ?? [])].join(" "));
      for (const { idea } of result.gaps) {
        for (const value of figuresOf(idea)) expect(known).toContain(value);
        expect(findTells(idea, voice)).toEqual([]);
      }
    }
  });
});

describe("anything somebody might paste", () => {
  it.each(Object.entries(HARD_TEXTS))("%s", (_, text) => {
    const { posts } = tearDown({ posts: [post("a", text), post("b", text, "transcript"), ...MAYA.competitorPosts], voice: maya });
    expect(posts).toHaveLength(6);
    for (const item of posts) expect(item.hookScore.total).toBe(sum(item.hookScore.lines.map((line) => line.earned)));
  });

  it("has nothing to say about nothing", () => {
    expect(tearDown({ posts: [] })).toEqual({ posts: [], patterns: [], gaps: [], doNotCopy: [] });
  });

  it("numbers a post when nobody said whose it is", () => {
    expect(tearDown({ posts: [{ ...DINNERS[0]!, account: "" }] }).posts[0]!.account).toBe("Post 1");
  });

  it("gives the same answer twice", () => {
    expect(tearDown({ posts: DINNERS, voice: maya })).toEqual(tearDown({ posts: DINNERS, voice: maya }));
  });
});
