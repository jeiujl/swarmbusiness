import { describe, expect, it } from "vitest";
import { getIssue, ISSUES, issuesForTrade } from "@/data/issues";
import { defaultSettings } from "@/data/settings";
import { DEFAULT_SHOP_ID, SHOPS } from "@/data/shops";
import { opensOn } from "@/lib/hours";
import { SETTINGS_LIMITS } from "@/lib/settings";
import { DEMO_SHOP_IDS, ESCALATION_TRIGGERS, URGENCIES, type Shop } from "@/lib/types";

const [northline, summit, redcedar] = SHOPS as [Shop, Shop, Shop];
const isUnique = (list: readonly string[]) =>
  new Set(list.map((entry) => entry.toLowerCase())).size === list.length;

describe("the shops", () => {
  it("are the three in the switcher, plumbing first", () => {
    expect(SHOPS.map(({ id }) => id)).toEqual([...DEMO_SHOP_IDS]);
    expect(SHOPS.map(({ trade }) => trade)).toEqual(["plumbing", "hvac", "roofing"]);
    expect(DEFAULT_SHOP_ID).toBe("northline");
    expect(SHOPS.map(({ code }) => code)).toEqual(["NL", "SA", "RC"]);
  });

  it("have people to send, and always two on call", () => {
    const techs = SHOPS.flatMap((shop) => shop.techs);
    expect(new Set(techs.map(({ id }) => id)).size).toBe(techs.length);
    for (const { techs: crew, shortName } of SHOPS) {
      expect(isUnique(crew.map(({ name }) => name)), shortName).toBe(true);
      expect(crew.filter(({ onCall }) => onCall).length, shortName).toBeGreaterThanOrEqual(2);
      for (const { name, role } of crew) {
        // The way it is written on a board magnet.
        expect(name).toMatch(/^\p{Lu}\p{Ll}+ \p{Lu}\.$/u);
        expect(role).toMatch(/^\p{Lu}/u);
      }
    }
  });
});

describe("the issue catalogue", () => {
  it("has a price and an urgency for everything callers ring about", () => {
    expect(new Set(ISSUES.map(({ id }) => id)).size).toBe(ISSUES.length);
    for (const issue of ISSUES) {
      expect(issue.defaultValue, issue.id).toBeGreaterThan(0);
      expect(URGENCIES.slice(0, 3), issue.id).toContain(issue.defaultUrgency);
      expect(getIssue(issue.id)).toBe(issue);
    }
    for (const { trade } of SHOPS) {
      expect(isUnique(issuesForTrade(trade).map(({ label }) => label))).toBe(true);
      expect(issuesForTrade(trade).length).toBeGreaterThanOrEqual(8);
    }
  });

  it("does not know what it does not know", () => {
    expect(getIssue("haunted_boiler")).toBeUndefined();
    expect(getIssue("constructor")).toBeUndefined();
    expect(issuesForTrade("electrical")).toEqual([]);
  });
});

describe.each(SHOPS.map((shop) => [shop.shortName, shop] as const))("%s starts with", (_, shop) => {
  const settings = defaultSettings(shop);

  it("office hours a small shop would keep", () => {
    const [sunday, ...week] = settings.hours;
    expect(week).toHaveLength(6);
    expect(sunday.open).toBe(false);
    for (const day of week.slice(0, 5)) expect(opensOn(day)).toBe(true);
    // Switching a closed day on should start from times somebody might keep.
    for (const day of settings.hours) {
      expect(day.from).toMatch(/^\d{2}:\d{2}$/);
      expect(day.to).toMatch(/^\d{2}:\d{2}$/);
      expect(day.from < day.to).toBe(true);
    }
  });

  it("greetings that say who is texting and ask one question", () => {
    const { afterHours, onJob } = settings.greetings;
    expect(afterHours).toContain("{opens}");
    expect(onJob).toContain("{owner}");
    for (const greeting of [afterHours, onJob]) {
      expect(greeting).toContain("{shop}");
      const tokens = [...greeting.matchAll(/\{(\w+)\}/g)].map((match) => match[1]);
      for (const token of tokens) expect(["shop", "owner", "opens"]).toContain(token);
      expect(greeting.match(/\?/g)).toHaveLength(1);
      expect(greeting.length).toBeLessThanOrEqual(SETTINGS_LIMITS.greeting);
    }
  });

  it("intake questions with the address always among them", () => {
    const questions = settings.intakeQuestions;
    expect(questions.length).toBeGreaterThanOrEqual(6);
    expect(isUnique(questions.map(({ id }) => id))).toBe(true);
    expect(isUnique(questions.map(({ label }) => label))).toBe(true);
    expect(questions.find(({ id }) => id === "address")).toMatchObject({ enabled: true });
    for (const question of questions) {
      expect(question).toMatchObject({ enabled: true, custom: false, demoReply: "" });
      expect(question.text.endsWith("?") || question.id === "photo", question.id).toBe(true);
      expect(question.label.length).toBeLessThanOrEqual(24);
    }
  });

  it("emergency words to listen for, each listed once", () => {
    const { emergencyKeywords } = settings;
    expect(emergencyKeywords.length).toBeGreaterThanOrEqual(8);
    expect(isUnique(emergencyKeywords)).toBe(true);
    for (const word of emergencyKeywords) expect(word).toMatch(/^\p{L}[\p{L} ]*\p{L}$/u);
  });

  it("places it drives to and the people to tell", () => {
    const { serviceAreas, escalation } = settings;
    expect(serviceAreas.length).toBeGreaterThanOrEqual(10);
    expect(isUnique(serviceAreas)).toBe(true);
    for (const area of serviceAreas) expect(area).toMatch(/^\p{Lu}/u);
    expect(Object.keys(escalation.rules).toSorted()).toEqual([...ESCALATION_TRIGGERS].toSorted());
    expect(escalation.rules.emergency).toBe(true);
    expect(escalation.ownerNumber).toMatch(/^\d{3}-•••-••\d\d$/);
    expect(escalation.ownerName).toMatch(/^\p{Lu}\p{Ll}+$/u);
    expect(escalation.noReplyMinutes).toBeGreaterThanOrEqual(5);
  });

  it("the catalogue price for everything in its trade", () => {
    expect(settings.jobValues).toEqual(
      Object.fromEntries(issuesForTrade(shop.trade).map((issue) => [issue.id, issue.defaultValue])),
    );
  });

  it("a copy of its own", () => {
    const mine = defaultSettings(shop);
    mine.hours[1].open = false;
    mine.greetings.onJob = "changed";
    mine.intakeQuestions.pop();
    mine.emergencyKeywords.length = 0;
    mine.escalation.rules.emergency = false;
    mine.serviceAreas.push("The moon");
    mine.jobValues[Object.keys(mine.jobValues)[0] ?? ""] = 1;
    expect(defaultSettings(shop)).toEqual(settings);
  });
});

describe("the settings owners notice first", () => {
  it("close Northline at 6 PM, so the call in the pitch is after hours", () => {
    const { hours, emergencyKeywords, serviceAreas } = defaultSettings(northline);
    for (const day of hours.slice(1, 6))
      expect(day).toEqual({ open: true, from: "08:00", to: "18:00" });
    expect(emergencyKeywords).toContain("burst");
    expect(serviceAreas).toContain("East York");
  });

  it("close each office on its own province’s holidays", () => {
    const calendars = SHOPS.map((shop) => defaultSettings(shop).holidays);
    expect(calendars).toEqual(["ON", "AB", "BC"]);
  });

  it("open Summit Air on Saturdays", () => {
    expect(defaultSettings(summit).hours.map(({ open }) => open)).toEqual([
      false,
      true,
      true,
      true,
      true,
      true,
      true,
    ]);
    expect(defaultSettings(redcedar).hours[6].open).toBe(false);
  });
});

describe("a shop that is not in the demo", () => {
  const stranger = (over: Partial<Shop>): Shop => ({ ...northline, id: "new-shop", ...over });

  it("starts from the demo shop in its trade", () => {
    const { region } = northline;
    expect(defaultSettings(stranger({ trade: "hvac" }))).toEqual(
      defaultSettings({ ...summit, region }),
    );
    expect(defaultSettings(stranger({ trade: "roofing" }))).toEqual(
      defaultSettings({ ...redcedar, region }),
    );
    expect(defaultSettings(stranger({ id: "constructor" }))).toEqual(defaultSettings(northline));
  });

  it("keeps the holidays of its own province or state", () => {
    expect(defaultSettings(stranger({ region: "QC" })).holidays).toBe("CANADA");
    expect(defaultSettings(stranger({ region: "NY" })).holidays).toBe("US");
  });

  it("gets usable settings even in a trade without one", () => {
    // Nobody has priced electrical work yet, and a plumber's prices would be wrong.
    const settings = defaultSettings(stranger({ trade: "electrical" }));
    expect(settings).toEqual({ ...defaultSettings(northline), jobValues: {} });
  });
});
