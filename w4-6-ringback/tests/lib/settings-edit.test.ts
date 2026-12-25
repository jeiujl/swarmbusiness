import { describe, expect, it } from "vitest";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { sanitizeSettings, SETTINGS_LIMITS } from "@/lib/settings";
import {
  canAddQuestion,
  changedSections,
  copyToWorkdays,
  customQuestion,
  GREETING_TOKENS,
  hoursProblem,
  insertToken,
  judgeMessage,
  maskTypedNumber,
  moveItem,
  restoreSection,
  SETTINGS_SECTIONS,
  unknownTokens,
  WEEK_ORDER,
  withDay,
} from "@/lib/settings-edit";
import type { DayHours, IntakeQuestion, Shop, ShopSettings } from "@/lib/types";

const [shop] = SHOPS as [Shop, ...Shop[]];
const original = defaultSettings(shop);

/** What comes back on the next visit. */
const reloaded = (settings: ShopSettings) =>
  sanitizeSettings(JSON.parse(JSON.stringify(settings)), original);

const edits: Record<(typeof SETTINGS_SECTIONS)[number], (settings: ShopSettings) => ShopSettings> =
  {
    hours: (settings) => ({
      ...settings,
      hours: withDay(settings.hours, 5, { open: true, from: "08:00", to: "17:00" }),
    }),
    greetings: (settings) => ({
      ...settings,
      greetings: { ...settings.greetings, onJob: "{owner} is on a roof. What’s up?" },
    }),
    questions: (settings) => ({
      ...settings,
      intakeQuestions: moveItem(settings.intakeQuestions, 5, 0),
    }),
    emergency: (settings) => ({ ...settings, emergencyKeywords: ["burst"] }),
    alerts: (settings) => ({
      ...settings,
      escalation: { ...settings.escalation, highValueThreshold: 900 },
    }),
    area: (settings) => ({ ...settings, serviceAreas: [] }),
    values: (settings) => ({
      ...settings,
      jobValues: { ...settings.jobValues, burst_pipe: 700 },
    }),
  };

describe("sections", () => {
  it("notices a change in each one, and only there", () => {
    expect(changedSections(original, original)).toEqual([]);
    expect(changedSections(structuredClone(original), original)).toEqual([]);
    for (const section of SETTINGS_SECTIONS) {
      const edited = edits[section](original);
      expect(changedSections(edited, original)).toEqual([section]);
      expect(reloaded(edited)).toEqual(edited);
    }
  });

  it("puts one section back and leaves the others", () => {
    const all = SETTINGS_SECTIONS.reduce((settings, id) => edits[id](settings), original);
    expect(changedSections(all, original)).toEqual([...SETTINGS_SECTIONS]);
    for (const section of SETTINGS_SECTIONS) {
      const restored = restoreSection(all, original, section);
      expect(changedSections(restored, original)).toEqual(
        SETTINGS_SECTIONS.filter((id) => id !== section),
      );
    }
  });
});

describe("moving an item", () => {
  it("shifts the ones in between", () => {
    expect(moveItem(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moveItem(["a", "b", "c", "d"], 3, 1)).toEqual(["a", "d", "b", "c"]);
  });

  it("ignores places that are not there", () => {
    const list = ["a", "b"];
    for (const [from, to] of [
      [0, 0],
      [0, 2],
      [-1, 1],
      [5, 0],
    ] as const) {
      expect(moveItem(list, from, to)).toEqual(list);
    }
  });
});

describe("business hours", () => {
  const open = (from: string, to: string): DayHours => ({ open: true, from, to });

  it("starts the week on Monday and has every day once", () => {
    expect(WEEK_ORDER[0]).toBe(1);
    expect([...WEEK_ORDER].sort()).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it("explains hours nobody could work", () => {
    expect(hoursProblem(open("08:00", "17:00"))).toBeNull();
    expect(hoursProblem(open("00:00", "23:59"))).toBeNull();
    expect(hoursProblem(open("17:00", "08:00"))).toBe("closes_before_opening");
    expect(hoursProblem(open("08:00", "08:00"))).toBe("closes_before_opening");
    expect(hoursProblem(open("14:00", "00:00"))).toBe("closes_at_midnight");
    expect(hoursProblem({ open: false, from: "17:00", to: "08:00" })).toBeNull();
  });

  it("copies one day from Monday to Friday and leaves the weekend alone", () => {
    const week = withDay(original.hours, 2, open("06:30", "15:00"));
    const copied = copyToWorkdays(week, 2);
    for (const day of [1, 2, 3, 4, 5] as const) expect(copied[day]).toEqual(open("06:30", "15:00"));
    expect(copied[0]).toEqual(week[0]);
    expect(copied[6]).toEqual(week[6]);
  });
});

describe("first texts", () => {
  it("knows which brackets stay empty", () => {
    for (const { greetings } of SHOPS.map(defaultSettings)) {
      expect(unknownTokens(greetings.afterHours + greetings.onJob)).toEqual([]);
    }
    expect(unknownTokens("{Shop}, { owner } and {opens}")).toEqual([]);
    expect(unknownTokens("Hi {name}, {shop} here. {name}? {}")).toEqual(["{name}", "{}"]);
  });

  it("puts a token at the cursor without gluing words together", () => {
    const at = (text: string, start: number, end = start) =>
      insertToken(text, "shop", { start, end })?.text;
    expect(at("", 0)).toBe("{shop}");
    expect(at("This is", 7)).toBe("This is {shop}");
    expect(at("This is ", 8)).toBe("This is {shop}");
    expect(at("Hi, here", 4)).toBe("Hi, {shop} here");
    expect(at("Call us.", 7)).toBe("Call us {shop}.");
    expect(at("Call NAME back", 5, 9)).toBe("Call {shop} back");
    expect(insertToken("Hi there", "owner", { start: 2, end: 2 })).toEqual({
      text: "Hi {owner} there",
      cursor: 10,
    });
  });

  it("never grows past what a greeting may be", () => {
    const full = "a".repeat(SETTINGS_LIMITS.greeting - 4);
    for (const token of GREETING_TOKENS) {
      expect(insertToken(full, token, { start: 0, end: 0 })).toBeNull();
    }
  });
});

describe("custom questions", () => {
  const typed = { label: "", text: "  Any pets we should know about? ", demoReply: " a big dog " };

  it("survive a visit exactly as they were added", () => {
    const question = customQuestion(original.intakeQuestions, typed);
    expect(question).toEqual({
      id: "custom-1",
      label: "Any pets we should know about?",
      text: "Any pets we should know about?",
      enabled: true,
      custom: true,
      demoReply: "a big dog",
    });
    const settings = { ...original, intakeQuestions: [...original.intakeQuestions, question] };
    expect(reloaded(settings)).toEqual(settings);
    expect(customQuestion(settings.intakeQuestions, typed).id).toBe("custom-2");
  });

  it("get a name that fits when only a long question was typed", () => {
    const text = `Is there anything ${"really ".repeat(12)}odd about the driveway?`;
    const { label } = customQuestion([], { ...typed, text });
    expect(label.length).toBeLessThanOrEqual(SETTINGS_LIMITS.questionLabel);
    expect(label).toMatch(/really…$/);
    const solid = customQuestion([], { ...typed, text: "x".repeat(200) }).label;
    expect(solid).toHaveLength(SETTINGS_LIMITS.questionLabel);
  });

  it("stop at the number that would still be there tomorrow", () => {
    let questions: IntakeQuestion[] = [...original.intakeQuestions];
    while (canAddQuestion(questions)) questions = [...questions, customQuestion(questions, typed)];
    expect(questions).toHaveLength(
      original.intakeQuestions.length + SETTINGS_LIMITS.customQuestions,
    );
    const settings = { ...original, intakeQuestions: questions };
    expect(reloaded(settings)).toEqual(settings);
  });
});

describe("trying a message", () => {
  const judge = (text: string) => judgeMessage(text, original.emergencyKeywords);

  it("says which words made it an emergency", () => {
    expect(judge("Pipe BURST, burst I tell you. Its flooding")).toEqual({
      emergency: true,
      because: ["BURST", "flooding"],
      ruledOut: [],
    });
  });

  it("says which words the caller ruled out", () => {
    expect(judge("tap drips but its not flooding")).toEqual({
      emergency: false,
      because: [],
      ruledOut: ["flooding"],
    });
    expect(judge("it was not flooding but now it is flooding")).toMatchObject({
      emergency: true,
      because: ["flooding"],
      ruledOut: [],
    });
  });

  it("has nothing to say about an empty box or an empty list", () => {
    const nothing = { emergency: false, because: [], ruledOut: [] };
    expect(judge("")).toEqual(nothing);
    expect(judgeMessage("pipe burst", [])).toEqual(nothing);
  });
});

describe("the owner's number", () => {
  it("hides the middle of a number typed in full, however it is written", () => {
    for (const typed of ["4165550105", "416-555-0105", "(416) 555 0105", "+1 416.555.0105"]) {
      expect(maskTypedNumber(typed)).toBe("416-•••-••05");
    }
  });

  it("keeps a masked number and waits for the rest of a half-typed one", () => {
    for (const { escalation } of SHOPS.map(defaultSettings)) {
      expect(maskTypedNumber(escalation.ownerNumber)).toBe(escalation.ownerNumber);
    }
    for (const typed of ["", "416", "416-555-010", "416-•••-••", "call Dave", "41655501055"]) {
      expect(maskTypedNumber(typed)).toBeNull();
    }
  });

  it("writes numbers that are still there on the next visit", () => {
    const ownerNumber = maskTypedNumber("604 555 0161") ?? "";
    const settings = { ...original, escalation: { ...original.escalation, ownerNumber } };
    expect(reloaded(settings)).toEqual(settings);
  });
});
