import { describe, expect, it } from "vitest";
import { ISSUES } from "@/data/issues";
import { scenariosFor } from "@/data/scenarios";
import { buildSeed } from "@/data/seed";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { buildRun, headline, type RunInput } from "@/lib/engine";
import { summarize } from "@/lib/metrics";
import { resolveActivity } from "@/lib/resolve";
import type {
  EscalationTrigger,
  Job,
  RecoveryOutcome,
  Scenario,
  ScenarioKind,
  Shop,
  ShopSettings,
} from "@/lib/types";
import { NEVER, question } from "./fixtures";
import { clashes, expectSoundRun, visibleText } from "./invariants";

/** A plain Wednesday, the Friday before a weekend, and a day in air conditioning season. */
const DAYS = ["2026-12-23", "2026-12-24", "2027-07-14"];

/** Where each kind of call may end up under factory settings. */
const OUTCOMES: Record<ScenarioKind, RecoveryOutcome[]> = {
  emergency: ["booked"],
  same_day: ["booked"],
  quote_request: ["quote_sent"],
  reschedule: ["booked"],
  price_shopper: ["booked", "quote_sent", "lost"],
  wrong_number: ["wrong_number"],
  angry_customer: ["needs_callback"],
  out_of_area: ["lost"],
  wants_a_person: ["needs_callback"],
  went_quiet: ["no_reply"],
  opt_out: ["opted_out"],
  safety_hazard: ["booked", "needs_callback"],
  tenant: ["booked", "needs_callback"],
  repeat_caller: ["booked", "needs_callback"],
  commercial: ["booked", "needs_callback", "quote_sent"],
  other_language: ["booked", "needs_callback"],
  insurance: ["booked", "needs_callback"],
  warranty: ["booked", "needs_callback"],
};

/** Everything an owner could do to Settings that a script has to survive. */
const VARIATIONS: Record<string, (settings: ShopSettings) => Partial<ShopSettings>> = {
  "a shop that never opens": () => ({ hours: NEVER }),
  "a shop that never closes": () => ({
    hours: NEVER.map(() => ({ open: true, from: "00:00", to: "23:59" })) as ShopSettings["hours"],
  }),
  "no keywords": () => ({ emergencyKeywords: [] }),
  "nowhere in the service area": () => ({ serviceAreas: [] }),
  "no intake questions": () => ({ intakeQuestions: [] }),
  "questions in reverse with one added": ({ intakeQuestions }) => ({
    intakeQuestions: [
      question("q-pets", { text: "Any pets?", custom: true, demoReply: "two cats" }),
      ...intakeQuestions.toReversed(),
    ],
  }),
  "every rule off": ({ escalation }) => ({ escalation: { ...escalation, rules: rules(false) } }),
  "every rule on for any amount": ({ escalation }) => ({
    escalation: { ...escalation, rules: rules(true), highValueThreshold: 0, ownerName: "" },
  }),
  "a greeting that has been emptied": () => ({ greetings: { afterHours: "", onJob: "" } }),
};

function rules(on: boolean): Record<EscalationTrigger, boolean> {
  return { emergency: on, angry_caller: on, asks_for_person: on, high_value: on, no_reply: on };
}

function setup(shop: Shop, scenario: Scenario, demoDay: string, over: Partial<ShopSettings> = {}) {
  const settings = { ...defaultSettings(shop), ...over };
  const input: RunInput = {
    scenario,
    shop,
    settings,
    demoDay,
    jobs: buildSeed(shop, demoDay).jobs,
  };
  return { input, run: buildRun(input) };
}

/** The figures a rep says out loud. They are pinned in docs/ARCHITECTURE.md. */
describe("the opening demo", () => {
  const [northline] = SHOPS;
  // Monday to Friday, the days around Christmas and New Year, leap day and summer.
  it.each([
    "2026-12-18",
    "2026-12-21",
    "2026-12-22",
    "2026-12-23",
    "2026-12-24",
    "2026-12-28",
    "2027-01-04",
    "2027-07-14",
    "2028-02-29",
  ])("wins job 32 of the month on %s", (day) => {
    if (!northline) throw new Error("There is no first shop.");
    const [scenario] = scenariosFor(northline, day);
    if (!scenario) throw new Error("There is no first scenario.");
    const { input, run } = setup(northline, scenario, day);

    expect(run.missedAt).toBe(`${day}T19:42:10`);
    expect(run.events[2]?.at).toBe(`${day}T19:42:18`);
    const summaries = run.events.map((event) => event.summary);
    expect(summaries).toContain("Flagged as an emergency because Priya said “burst”.");
    expect(summaries).toContain("Offered 8:30 PM or 9:15 PM tonight.");
    expect(run.job).toMatchObject({
      id: "NL-4131",
      status: "booked",
      urgency: "emergency",
      techId: "nl-marco",
      slot: { start: `${day}T20:30:00` },
      ownerAlerted: true,
    });

    const { shop, settings, jobs } = input;
    const month = buildSeed(shop, day).calls;
    const after = resolveActivity({
      shop,
      settings,
      calls: [run.call, ...month],
      jobs: run.job ? [run.job, ...jobs] : jobs,
    });
    expect(after.calls[0]?.value).toBe(650);
    expect(summarize(after.calls)).toMatchObject({ booked: 32, revenue: 17_825 });
  });
});

describe.each(SHOPS.map((shop) => [shop.shortName, shop] as const))("%s", (_, shop) => {
  describe.each(DAYS)("on %s", (day) => {
    const scenarios = scenariosFor(shop, day);

    it("opens on a board with nobody in two places", () => {
      const { jobs } = buildSeed(shop, day);
      expect(jobs.length).toBeGreaterThan(20);
      expect(jobs.flatMap((job) => clashes(job, jobs))).toEqual([]);
    });

    it("has a full set of calls, each with its own id", () => {
      expect(scenarios.length).toBeGreaterThanOrEqual(8);
      expect(new Set(scenarios.map((scenario) => scenario.id)).size).toBe(scenarios.length);
      expect(scenarios[0]?.expectedUrgency).toBe("emergency");
      for (const scenario of scenarios) expect(scenario.shopId).toBe(shop.id);
    });

    it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))(
      "plays %s",
      (_, scenario) => {
        const { input, run } = setup(shop, scenario, day);
        expectSoundRun(run, input);
        expect(run.totalMs).toBeGreaterThanOrEqual(28_000);
        expect(run.totalMs).toBeLessThanOrEqual(45_000);

        const outcome = run.job?.status ?? run.call.result;
        expect(OUTCOMES[scenario.kind]).toContain(outcome);
        expect(run.call.urgency).toBe(scenario.expectedUrgency);
      },
    );

    it.each(Object.keys(VARIATIONS))("survives %s", (name) => {
      for (const scenario of scenarios) {
        const over = VARIATIONS[name]?.(defaultSettings(shop));
        const { input, run } = setup(shop, scenario, day, over);
        expectSoundRun(run, input);
      }
    });

    it("never books one tech twice when every call is played in a row", () => {
      const settings = defaultSettings(shop);
      let board: Job[] = buildSeed(shop, day).jobs;
      const before = board.length;
      // Twice round, because a rehearsed demo runs everything again.
      for (const scenario of [...scenarios, ...scenarios]) {
        const { job } = buildRun({ scenario, shop, settings, demoDay: day, jobs: board });
        if (!job) continue;
        expect(clashes(job, board)).toEqual([]);
        board = [...board.filter((other) => other.callId !== job.callId), job];
      }
      const created = scenarios.filter(
        ({ kind }) => !["wrong_number", "went_quiet", "opt_out"].includes(kind),
      );
      expect(board.length).toBe(before + created.length);
      expect(new Set(board.map((job) => job.id)).size).toBe(board.length);
    });
  });

  const scenarios = [
    ...new Map(DAYS.flatMap((day) => scenariosFor(shop, day)).map((s) => [s.id, s])).values(),
  ];

  it.each(scenarios.map((scenario) => [scenario.id, scenario] as const))(
    "%s keeps to the script language",
    (_, scenario) => {
      const settings = defaultSettings(shop);
      const { steps } = scenario;

      // An outcome ends the run, so anything after it would never be seen.
      const outcomeAt = steps.findIndex((step) =>
        ["book", "quote", "callback", "close"].includes(step.do),
      );
      expect(outcomeAt).toBe(steps.length - 1);

      // Answers are looked up by question id. A typo would silently drop the question.
      const known = settings.intakeQuestions.map((item) => item.id);
      for (const step of steps) {
        if (step.do === "intake")
          expect(known).toEqual(expect.arrayContaining(Object.keys(step.answers)));
      }
      if (scenario.issueId !== null) {
        expect(ISSUES.find((issue) => issue.id === scenario.issueId)?.trade).toBe(shop.trade);
      }
      const inArea = settings.serviceAreas.includes(scenario.caller.area);
      expect(inArea || scenario.kind === "out_of_area" || scenario.issueId === null).toBe(true);
      if (steps.some((step) => step.do === "book")) {
        expect(steps.some((step) => step.do === "check_area")).toBe(true);
      }

      const pitch = headline(scenario, shop, settings);
      for (const text of [pitch.headline, pitch.sub, scenario.title, scenario.setup]) {
        expect(text).not.toMatch(/[{}]/);
        expect(text).toBe(text.trim());
      }
      expect(scenario.caller.maskedNumber).toMatch(/^\d{3}-•••-••\d\d$/);
    },
  );

  it("books out-of-town calls once the town is in Settings", () => {
    const declined = scenarios.filter((scenario) => scenario.kind === "out_of_area");
    expect(declined.length).toBeGreaterThan(0);
    for (const scenario of declined) {
      const factory = defaultSettings(shop);
      const serviceAreas = [...factory.serviceAreas, scenario.caller.area];
      const { input, run } = setup(shop, scenario, "2026-12-23", { serviceAreas });
      expectSoundRun(run, input);
      expect(run.job?.status).toBe("booked");
    }
  });

  it("does not let RingBack break the house style", () => {
    for (const day of DAYS) {
      for (const scenario of scenariosFor(shop, day)) {
        const { run } = setup(shop, scenario, day);
        for (const text of visibleText(run).filter((value) => !value.includes("•"))) {
          expect(text).not.toMatch(/[—–·→]|\p{Extended_Pictographic}/u);
        }
      }
    }
  });
});
