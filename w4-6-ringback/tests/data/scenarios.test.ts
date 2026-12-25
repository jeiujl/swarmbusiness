import { describe, expect, it } from "vitest";
import { issuesForTrade } from "@/data/issues";
import { scenariosFor } from "@/data/scenarios";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { addDays } from "@/lib/time";
import type { Scenario, ScriptStep, Shop } from "@/lib/types";

const [northline, summit, redcedar] = SHOPS as [Shop, Shop, Shop];
const WINTER = "2026-12-23";
const SUMMER = "2027-07-14";
const everyScenario = SHOPS.flatMap((shop) =>
  [...scenariosFor(shop, WINTER), ...scenariosFor(shop, SUMMER)].filter(
    (scenario, index, all) => all.findIndex(({ id }) => id === scenario.id) === index,
  ),
);

/** What the engine can fill in, and where. Anything else would reach the screen in braces. */
const ANYWHERE = ["shop", "owner", "name", "opens", "value", "low", "high"];
const PITCH = ["time", "shop", "value"];
const TOKENS: Partial<Record<ScriptStep["do"], string[]>> = {
  offer_slots: ["slotA", "slotB", "timeA", "timeB", "tech"],
  book: ["tech", "job", "slot"],
};

const tokensIn = (value: unknown): string[] =>
  [...JSON.stringify(value).matchAll(/\{\s*([a-z]+)\s*\}/gi)].map((match) => match[1] ?? "");

describe("the picker", () => {
  it.each(SHOPS)("has ten different calls for $shortName, the emergency first", (shop) => {
    for (const day of [WINTER, SUMMER]) {
      const scenarios = scenariosFor(shop, day);
      expect(scenarios).toHaveLength(10);
      expect(scenarios[0]?.kind).toBe("emergency");
      expect(new Set(scenarios.map(({ title }) => title)).size).toBe(10);
      expect(new Set(scenarios.map(({ missedAt }) => missedAt)).size).toBe(10);
      // At least the eight kinds an owner is sure to ask about.
      const kinds = new Set(scenarios.map(({ kind }) => kind));
      for (const kind of [
        "emergency",
        "same_day",
        "quote_request",
        "reschedule",
        "price_shopper",
        "wrong_number",
        "angry_customer",
        "out_of_area",
      ] as const) {
        expect(kinds, `${shop.id} ${kind}`).toContain(kind);
      }
    }
  });

  it("gives every caller a name, a number and an address of their own", () => {
    const spread = (pick: (scenario: Scenario) => string) => new Set(everyScenario.map(pick)).size;
    expect(spread(({ id }) => id)).toBe(everyScenario.length);
    expect(spread(({ caller }) => caller.firstName)).toBe(everyScenario.length);
    expect(spread(({ caller }) => caller.maskedNumber)).toBe(everyScenario.length);
    expect(spread(({ caller }) => caller.address)).toBe(everyScenario.length);
    for (const { missedAt, ringSec, textBackSec } of everyScenario) {
      expect(missedAt).toMatch(/^([01]\d|2[0-3]):[0-5]\d:[0-5]\d$/);
      expect(ringSec).toBeGreaterThanOrEqual(15);
      expect(ringSec).toBeLessThanOrEqual(40);
      expect(textBackSec).toBeGreaterThanOrEqual(5);
      expect(textBackSec).toBeLessThanOrEqual(14);
    }
  });

  it("opens on the call in the pitch", () => {
    const [hero] = scenariosFor(northline, WINTER);
    expect(hero).toMatchObject({
      id: "burst-pipe",
      issueId: "burst_pipe",
      missedAt: "19:42:10",
      textBackSec: 8,
      caller: { firstName: "Priya", area: "East York" },
    });
  });

  it("is empty for a shop that has no scripts", () => {
    expect(scenariosFor({ ...northline, id: "somewhere-else" }, WINTER)).toEqual([]);
    expect(scenariosFor({ ...northline, id: "constructor" }, WINTER)).toEqual([]);
  });

  it("hands out a list nobody else is holding", () => {
    for (const shop of SHOPS) {
      const before = scenariosFor(shop, WINTER).map(({ id }) => id);
      scenariosFor(shop, WINTER).reverse().pop();
      expect(scenariosFor(shop, WINTER).map(({ id }) => id)).toEqual(before);
    }
  });
});

describe("the seasons", () => {
  const emergencyOn = (day: string) => scenariosFor(summit, day)[0]?.issueId;

  it("swaps the furnace for the air conditioner from May to September", () => {
    const months = Array.from({ length: 12 }, (_, month) =>
      emergencyOn(`2027-${String(month + 1).padStart(2, "0")}-15`),
    );
    const winter = Array<string>(4).fill("no_heat");
    const summer = Array<string>(5).fill("no_cooling");
    expect(months).toEqual([...winter, ...summer, ...winter.slice(1)]);
    expect([emergencyOn("2027-04-30"), emergencyOn("2027-05-01")]).toEqual([
      "no_heat",
      "no_cooling",
    ]);
    expect([emergencyOn("2027-09-30"), emergencyOn("2027-10-01")]).toEqual([
      "no_cooling",
      "no_heat",
    ]);
  });

  it("changes nothing else", () => {
    expect(scenariosFor(summit, SUMMER).slice(1)).toEqual(scenariosFor(summit, WINTER).slice(1));
    for (const shop of [northline, redcedar]) {
      expect(scenariosFor(shop, SUMMER)).toEqual(scenariosFor(shop, WINTER));
    }
  });

  it("works the day out when nobody passes one", () => {
    const shopIds = scenariosFor(northline).map(({ shopId }) => shopId);
    expect(shopIds).toEqual(Array<string>(10).fill("northline"));
    expect(["no_heat", "no_cooling"]).toContain(scenariosFor(summit)[0]?.issueId);
    expect(emergencyOn(addDays("2027-05-01", -1))).toBe("no_heat");
  });
});

describe.each(everyScenario.map((scenario) => [scenario.id, scenario] as const))(
  "%s",
  (_, scenario) => {
    const shop = SHOPS.find(({ id }) => id === scenario.shopId);
    if (!shop) throw new Error(`${scenario.id} belongs to nobody.`);
    const settings = defaultSettings(shop);

    it("asks and prices what the shop knows about", () => {
      if (scenario.issueId !== null) {
        const issues = issuesForTrade(shop.trade).map(({ id }) => id);
        expect(issues).toContain(scenario.issueId);
      }
      // An answer to a question nobody asks would never be heard, and nobody would notice.
      const questions = settings.intakeQuestions.map(({ id }) => id);
      const answered = scenario.steps.flatMap((step) =>
        step.do === "intake" ? Object.keys(step.answers) : [],
      );
      for (const id of answered) expect(questions).toContain(id);
      if (scenario.steps.some((step) => step.do === "book" && !step.rescheduled)) {
        expect(answered).toContain("address");
      }
    });

    it("calls from the service area, unless being too far away is the point", () => {
      const nearby = settings.serviceAreas.includes(scenario.caller.area);
      expect(nearby).toBe(scenario.kind !== "out_of_area");
    });

    it("only uses tokens the engine can fill where they are used", () => {
      for (const token of tokensIn(scenario.hook)) expect(PITCH).toContain(token);
      expect(tokensIn([scenario.title, scenario.setup, scenario.jobNote])).toEqual([]);
      for (const step of scenario.steps) {
        const allowed = [...ANYWHERE, ...(TOKENS[step.do] ?? [])];
        for (const token of tokensIn(step)) expect(allowed, step.do).toContain(token);
      }
      // A price needs an issue to look it up by.
      if (scenario.issueId === null) {
        const priced = tokensIn(scenario).filter((token) =>
          ["value", "low", "high"].includes(token),
        );
        expect(priced).toEqual([]);
      }
    });

    it("greets first and lets the caller speak before judging how urgent it is", () => {
      const order = scenario.steps.map((step) => step.do);
      expect(order[0]).toBe("greet");
      const classified = order.indexOf("classify");
      if (classified >= 0) expect(order.indexOf("caller")).toBeLessThan(classified);
      expect(classified >= 0).toBe(scenario.expectedUrgency !== "none");
    });

    it("calls nobody by a name they have not given", () => {
      // Somebody who has been a customer before is recognised by their number.
      const onFile = ["reschedule", "angry_customer", "repeat_caller", "warranty"];
      let introduced = onFile.includes(scenario.kind);
      for (const step of scenario.steps) {
        if (step.do === "caller") introduced ||= step.text.includes(scenario.caller.firstName);
        // The owner reads the summary, not the caller.
        else if (step.do !== "escalate" && !introduced)
          expect(tokensIn(step)).not.toContain("name");
      }
    });

    it("tells somebody whenever it promises a call", () => {
      const promised = scenario.steps.some((step) => step.do === "callback");
      if (promised) expect(scenario.steps.map((step) => step.do)).toContain("escalate");
    });

    it("tells the tech something worth knowing", () => {
      const booksOrCalls = scenario.steps.some((step) =>
        ["book", "quote", "callback"].includes(step.do),
      );
      if (!booksOrCalls) return;
      expect(scenario.jobNote.length).toBeGreaterThan(30);
      expect(scenario.jobNote).toMatch(/^[\p{Lu}\d].*\.$/su);
    });
  },
);
