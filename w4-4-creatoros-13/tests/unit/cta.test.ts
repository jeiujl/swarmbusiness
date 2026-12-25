import { describe, expect, it } from "vitest";
import { CTA_GOALS, CTA_RUBRIC } from "@/lib/engine/rubrics";
import { buildCtas } from "@/lib/engine/skills/cta";
import { scorerFor } from "@/lib/engine/skills/cta/score";
import { findTells } from "@/lib/engine/skills/humanizer";
import { bare, figuresOf } from "@/lib/engine/skills/retention/script";
import { cloneVoice } from "@/lib/engine/skills/voice-cloner";
import { findSlots, sum } from "@/lib/engine/text";
import type { CtaGoal, CtaReport, Score, Transcript, VoiceProfile } from "@/lib/engine/types";
import { MAYA } from "@/lib/fixtures";
import { BEX, HARD_TEXTS, INES, THIN, TOMAS } from "../fixtures/voices";

const GOALS = Object.keys(CTA_GOALS) as CtaGoal[];
const maya = cloneVoice({ creator: MAYA.creator, transcripts: MAYA.transcripts });
const thin = cloneVoice(THIN.input);

interface Piece {
  name: string;
  content: string;
  voice: VoiceProfile;
}
const piecesOf = (transcripts: readonly Transcript[], voice: VoiceProfile): Piece[] => transcripts.map(({ id, text }) => ({ name: id, content: text, voice }));

const PIECES: Piece[] = [
  { name: "maya-rough", content: MAYA.roughScript, voice: maya },
  ...piecesOf(MAYA.transcripts, maya),
  ...[TOMAS, INES, BEX, THIN].flatMap(({ input }) => piecesOf(input.transcripts, cloneVoice(input))),
];

const every = (offer?: string): [string, Piece, CtaGoal, CtaReport][] =>
  PIECES.flatMap((piece) =>
    GOALS.flatMap((goal) =>
      [0, 1, 2].map((variant): [string, Piece, CtaGoal, CtaReport] => [
        `${piece.name}, ${goal}, take ${variant}`,
        piece,
        goal,
        buildCtas({ voice: piece.voice, content: piece.content, goal, offer, variant }),
      ]),
    ),
  );

function expectToAddUp(score: Score) {
  expect(score.lines.map((line) => line.id)).toEqual(CTA_RUBRIC.map((line) => line.id));
  expect(score.total).toBe(sum(score.lines.map((line) => line.earned)));
  for (const line of score.lines) {
    expect(line.earned).toBe(sum(line.checks.map((check) => check.earned)));
    for (const check of line.checks) {
      expect(check.earned).toBeGreaterThanOrEqual(0);
      expect(check.earned).toBeLessThanOrEqual(check.max);
      expect(check.note).not.toBe("");
    }
  }
}

const ALL = every();

const actionOf = (score: Score) => score.lines.find((line) => line.id === "single-ask")!.checks[0]!.earned;

describe("the bolted-on ask", () => {
  const { bolted } = buildCtas({ voice: maya, content: MAYA.roughScript, goal: "save" });

  it("finds it, and scores it for what it is", () => {
    expect(bolted!.text).toContain("don't forget to like and follow");
    expect(bolted!.score.total).toBeLessThan(35);
    expectToAddUp(bolted!.score);
  });

  it("leaves a good ending alone", () => {
    for (const { text } of MAYA.transcripts) expect(buildCtas({ voice: maya, content: text, goal: "save" }).bolted).toBeNull();
    for (const { text } of TOMAS.input.transcripts) expect(buildCtas({ voice: cloneVoice(TOMAS.input), content: text, goal: "save" }).bolted).toBeNull();
  });
});

describe("an ask that grows out of the script", () => {
  const save = [0, 1, 2].flatMap((variant) => buildCtas({ voice: maya, content: MAYA.roughScript, goal: "save", variant }).options);

  it("hangs on the 30 posts and names the moment they'll be offered again", () => {
    expect(save.map((option) => option.full).join("\n")).toContain("the next time a planner offers you 30 posts in ten seconds");
  });

  it("uses Maya's own way of asking", () => {
    expect(save.filter((option) => /\bSave this\b/.test(option.full)).length).toBeGreaterThan(4);
    expect(save.some((option) => option.full.startsWith("Fact or hype?"))).toBe(true);
  });

  it("beats the bolted-on one by a long way", () => {
    const { bolted, options } = buildCtas({ voice: maya, content: MAYA.roughScript, goal: "save" });
    expect(options[0]!.score.total).toBeGreaterThan(bolted!.score.total + 50);
  });

  it("asks politely when that's how they talk, and never spells it out for the others", () => {
    const [formal] = buildCtas({ voice: cloneVoice(INES.input), content: INES.input.transcripts[0]!.text, goal: "save" }).options;
    expect(formal!.full).toMatch(/[Pp]lease save/);
    expect(formal!.full).not.toMatch(/\w'(?:ll|re|ve|t)\b/);
    expect(save.some((option) => /[Pp]lease/.test(option.full))).toBe(false);
  });
});

describe("every option", () => {
  it.each(ALL)("%s", (_, { content, voice }, __, { options }) => {
    expect(options.length).toBeGreaterThanOrEqual(1);
    expect(options.length).toBeLessThanOrEqual(3);
    expect(new Set(options.map((option) => option.full)).size).toBe(options.length);
    expect(options.map((option) => option.score.total)).toEqual(options.map((option) => option.score.total).sort((a, b) => b - a));
    for (const option of options) {
      expectToAddUp(option.score);
      expect(option.full).toBe([option.bridge, option.ask].filter(Boolean).join(" "));
      expect(actionOf(option.score)).toBe(12);
      expect(option.why).toMatch(/\.$/);
      expect(findTells(option.full, voice)).toEqual([]);
      const facts = voice.facts.map((fact) => fact.text).join(" ");
      for (const value of figuresOf(option.full)) expect(figuresOf(`${content} ${facts}`)).toContain(value);
    }
  });

  it("picks up words that are really in the content", () => {
    for (const [, { content, voice }, , { options }] of ALL) {
      const known = bare(`${content} ${voice.niche.audienceEvidence ?? ""} ${voice.facts.map((fact) => fact.text).join(" ")}`);
      for (const { anchor } of options) if (anchor) expect(known).toContain(bare(anchor));
    }
  });

  it("holds on to more than one thing in the content when there's more than one", () => {
    const { options } = buildCtas({ voice: maya, content: MAYA.roughScript, goal: "save" });
    expect(new Set(options.map((option) => option.anchor)).size).toBe(3);
  });

  it("never offers the same ask twice, with or without a line in front", () => {
    for (const [name, , , { options }] of ALL) {
      for (const one of options) {
        for (const other of options) if (one !== other) expect(one.full.endsWith(` ${other.full}`), `${name}: ${one.full}`).toBe(false);
      }
    }
  });

  it("gets the pronouns right when it's about a friend", () => {
    for (const [name, , goal, { options }] of ALL) {
      if (goal !== "share") continue;
      for (const { full } of options) expect(full, name).not.toMatch(/\b(?:helps?|makes?|gives?|tells?|for|with|to) they\b|\bthem (?:are|is|have|will)\b/i);
    }
  });

  it("fills in with one gap when a script only gives it one or two details", () => {
    const { options } = buildCtas({ voice: thin, content: THIN.input.transcripts[0]!.text, goal: "follow" });
    expect(options).toHaveLength(2);
    expect(findSlots(options[0]!.full)).toEqual([]);
    expect(findSlots(options[1]!.full)).toHaveLength(1);
    expect(options[0]!.score.total).toBeGreaterThan(options[1]!.score.total);
  });

  it("is new on the next take", () => {
    for (const goal of GOALS) {
      const take = (variant: number) => buildCtas({ voice: maya, content: MAYA.roughScript, goal, variant }).options.map((option) => option.full);
      expect(take(1).filter((full) => take(0).includes(full))).toEqual([]);
    }
  });

  it("never lends Maya's lines to anybody else", () => {
    for (const [, { voice }, , { options }] of ALL) {
      if (voice === maya) continue;
      for (const { full } of options) expect(full).not.toMatch(/okay, so|here's the thing|fact or hype/i);
    }
  });
});

describe("what's on the other side of the ask", () => {
  const ask = (goal: CtaGoal, offer?: string) => buildCtas({ voice: maya, content: MAYA.roughScript, goal, offer }).options;

  it.each([
    ["free prompt checklist", "my free prompt checklist"],
    ["My free prompt checklist.", "my free prompt checklist"],
    ["I'll send you my template", "my template"],
    ["download the 7-day plan", "the 7-day plan"],
    ["10% off your first order", "10% off your first order"],
    ["coaching", " coaching"],
  ])("fits %s into the sentence", (offer, expected) => {
    for (const goal of ["link", "lead"] as const) for (const option of ask(goal, offer)) expect(option.full.toLowerCase()).toContain(expected);
  });

  it("turns an action into a reason to tap", () => {
    for (const option of ask("link", "Book a free call")) expect(option.full).toContain("to book a free call");
  });

  it("leaves a gap when nobody has said what it is, and scores nothing for it", () => {
    for (const goal of ["link", "lead"] as const) {
      for (const option of ask(goal)) {
        expect(findSlots(option.full).length).toBe(1);
        expect(option.score.lines.find((line) => line.id === "reason")!.checks[0]!.earned).toBe(0);
      }
    }
  });

  it("names the offer and nothing else that isn't in the script", () => {
    for (const { voice, content } of PIECES) {
      for (const goal of ["link", "lead"] as const) {
        for (const option of buildCtas({ voice, content, goal, offer: "my 12-page shopping list" }).options) {
          expect(findTells(option.full, voice)).toEqual([]);
          expect(option.full.toLowerCase()).toContain("my 12-page shopping list");
        }
      }
    }
  });
});

describe("scoring", () => {
  const content = MAYA.roughScript;
  const total = (text: string) => scorerFor(content, maya)(text).total;

  it("knows a good ask from a stock one", () => {
    expect(total("Save this for the next time a planner offers you 30 posts in ten seconds.")).toBeGreaterThan(85);
    expect(total("Like, save and follow for more tips!")).toBeLessThan(40);
    expect(total("Follow for more.")).toBeLessThan(50);
  });

  it("takes points for every extra thing to do", () => {
    const one = total("Save this before you post all 30.");
    const two = total("Save this and send it to a friend before you post all 30.");
    const three = total("Save this, send it to a friend and follow before you post all 30.");
    expect(one).toBeGreaterThan(two);
    expect(two).toBeGreaterThan(three);
  });

  it("hears the voice change into an advert", () => {
    expect(total("Hurry, this exclusive planner offer ends soon.")).toBeLessThan(45);
  });
});

describe("anything somebody might paste", () => {
  it.each(Object.entries(HARD_TEXTS))("%s", (_, content) => {
    for (const goal of GOALS) {
      const { options } = buildCtas({ voice: thin, content, goal });
      expect(options.length).toBeGreaterThanOrEqual(1);
      for (const option of options) expectToAddUp(option.score);
    }
    expect(() => buildCtas({ voice: maya, content: MAYA.roughScript, goal: "link", offer: content })).not.toThrow();
  });

  it("asks for the script when there isn't one", () => {
    const { bolted, options } = buildCtas({ voice: maya, content: "", goal: "save" });
    expect(bolted).toBeNull();
    expect(options).toHaveLength(1);
    expect(options[0]!.why).toMatch(/^Paste the script/);
    expect(findSlots(options[0]!.full)).toHaveLength(1);
  });

  it("gives the same answer twice", () => {
    const input = { voice: maya, content: MAYA.roughScript, goal: "share" as const, variant: 2 };
    expect(buildCtas(input)).toEqual(buildCtas(input));
  });
});
