import { beforeAll, describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { USES } from "../catalog";
import { buildCityModel, simulateAllNow, simulateVacancy, type CityModel } from "../engine";
import * as format from "../format";
import { USE_IDS, type Vacancy, type VacancySimulation } from "../types";
import {
  BRIEF_NAME_LIMIT,
  BRIEF_NOTE_LIMIT,
  buildBrief,
  type BriefModel,
  type BriefOptions,
} from "./brief-model";

const HERO = "2950-dundas-st-w";
const demo = loadDemoFromDisk();
let model: CityModel;
let simulations: VacancySimulation[];

beforeAll(() => {
  model = buildCityModel(demo.dataset, demo.geometry);
  simulations = Object.values(simulateAllNow(model));
});

function brief(id: string, options?: BriefOptions): BriefModel {
  const result = buildBrief(model, id, options);
  if (!result) throw new Error(`No storefront "${id}"`);
  return result;
}

/** The demo city with one storefront changed. */
function withVacancy(change: Partial<Vacancy>): CityModel {
  const vacancies = demo.dataset.vacancies.map((vacancy) =>
    vacancy.id === HERO ? { ...vacancy, ...change } : vacancy,
  );
  return buildCityModel({ ...demo.dataset, vacancies }, demo.geometry);
}

/** Every string anywhere in the model. */
function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (value && typeof value === "object") return Object.values(value).flatMap(strings);
  return [];
}

describe("the brief for a storefront with a winner", () => {
  it("marks the winner once, on top, and lists every type once", () => {
    const { rows, extras } = brief(HERO).comparison;
    const all = [...rows, ...extras];
    expect(all.map((row) => row.use).toSorted()).toEqual(USE_IDS.toSorted());
    expect(all.filter((row) => row.winner)).toEqual([rows[0]]);
    expect(rows[0].use).toBe("grocery");
  });

  it("moves the winner up when it is not one of the five core types", () => {
    const extra = simulations.find(({ winner }) => winner !== null && !USES[winner].core);
    if (!extra) throw new Error("The demo needs a storefront won by an extra type");
    const { rows, extras } = brief(extra.vacancyId).comparison;
    expect(rows[0]).toMatchObject({ use: extra.winner, winner: true });
    expect(rows).toHaveLength(6);
    expect(extras).toHaveLength(1);
  });

  it("prints the engine's figures", () => {
    const { uses } = simulateVacancy(model, HERO);
    const { comparison, landlord } = brief(HERO);
    const [winner] = uses;
    expect(comparison.rows[0]).toMatchObject({
      visits: { text: format.integer(winner.footTraffic.total), value: winner.footTraffic.total },
      sales: {
        text: format.moneyRange(winner.revenue.low, winner.revenue.high),
        base: winner.revenue.base,
      },
      unmetWon: { value: winner.capture.unmetCaptured },
      rentShare: { text: format.percent(winner.rent.ratio, 1) },
    });
    expect(landlord?.rows.at(-1)).toMatchObject({
      today: { value: winner.uplift.valueVacant },
      leased: { value: winner.uplift.valueLeased },
      change: { value: winner.uplift.valueUplift },
    });
  });

  it("describes the property and the neighborhood it stands in", () => {
    const { property, neighborhood, map } = brief(HERO);
    expect(property.address).toBe("2950 Dundas St W");
    expect(property.place).toBe("The Junction, West end, Toronto");
    expect(property.facts).toContainEqual({
      label: "Size",
      numeric: true,
      text: format.sqft(9600),
      value: 9600,
    });
    expect(neighborhood?.categories.filter((row) => row.featured)).toMatchObject([
      { category: "groceries" },
    ]);
    expect(map.use).toBe("grocery");
    expect(map.caption).toContain("Dark marks are food shops.");
  });
});

describe("the brief for a storefront without a winner", () => {
  const losers = () => simulations.filter(({ winner }) => winner === null);

  it("recommends nothing and features the type that comes closest", () => {
    for (const { vacancyId, uses } of losers()) {
      const { verdict, comparison, map } = brief(vacancyId);
      const ruledOut = uses.every(({ viability }) => viability === "blocked");
      expect(verdict.outcome).toBe(ruledOut ? "ruled-out" : "none");
      expect([...comparison.rows, ...comparison.extras].some((row) => row.winner)).toBe(false);
      expect(map.use).toBe(ruledOut ? null : uses[0].use);
    }
  });

  it("quotes the landlord the same rent as the verdict", () => {
    for (const { vacancyId } of losers()) {
      const { verdict, landlord } = brief(vacancyId);
      const rent = landlord?.rows[0]?.leased.value;
      if (rent === undefined) expect(verdict.headline).toMatch(/at any rent|can open here/);
      else expect(verdict.body).toContain(`up to ${format.rate(rent as number)} `);
    }
  });
});

it("has something to say when no type can open at all", () => {
  const blocked = withVacancy({
    zoning: {
      code: "EL 1.0",
      note: "Employment light industrial.",
      prohibited: [...USE_IDS],
      conditional: [],
    },
  });
  const result = buildBrief(blocked, HERO);
  expect(result?.verdict.outcome).toBe("ruled-out");
  expect(result?.landlord).toBeNull();
  expect(result?.map.use).toBeNull();
  expect(result?.comparison.rows.every((row) => row.ruledOut !== null)).toBe(true);
  expect(result?.assumptions.facts).toHaveLength(USE_IDS.length);
});

it("works for a storefront outside every neighborhood", () => {
  const result = buildBrief(withVacancy({ neighborhoodId: "nowhere" }), HERO);
  expect(result?.neighborhood).toBeNull();
  expect(result?.property.place).toBe("Toronto");
});

describe("what the broker adds", () => {
  it("prints names, note and date, and leaves empty fields off the page", () => {
    const issue = brief(HERO, {
      preparedFor: "  Harbour Foods  ",
      preparedBy: "   ",
      note: "Two lines\nbecome one.",
      date: new Date(2026, 2, 5),
    }).issue;
    expect(issue).toEqual({
      preparedFor: "Harbour Foods",
      preparedBy: null,
      note: "Two lines become one.",
      date: "March 5, 2026",
    });
    expect(brief(HERO).issue).toEqual({
      preparedFor: null,
      preparedBy: null,
      note: null,
      date: null,
    });
  });

  it("clips text that would push the page past one sheet", () => {
    const { issue } = brief(HERO, { preparedFor: "x".repeat(500), note: "y".repeat(900) });
    expect(issue.preparedFor).toHaveLength(BRIEF_NAME_LIMIT);
    expect(issue.note).toHaveLength(BRIEF_NOTE_LIMIT);
    expect(issue.note?.endsWith("…")).toBe(true);
  });
});

describe("the notice", () => {
  it("carries the exact demo disclaimer", () => {
    expect(brief(HERO).notice.dataset).toBe("Modeled demo data — not official statistics.");
  });

  it("names the file once a dataset is imported", () => {
    const imported = buildCityModel(
      { ...demo.dataset, source: { kind: "import", filename: "ottawa.csv" } },
      demo.geometry,
    );
    expect(buildBrief(imported, HERO)?.notice.dataset).toContain("ottawa.csv");
  });
});

it("returns null for an unknown storefront", () => {
  expect(buildBrief(model, "nowhere")).toBeNull();
});

it("is plain JSON without broken figures, for every storefront in the demo", () => {
  for (const simulation of simulations) {
    const result = brief(simulation.vacancyId, { simulation });
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
    for (const text of strings(result))
      expect(text).not.toMatch(/NaN|Infinity|undefined|null|n\/a/);
  }
});
