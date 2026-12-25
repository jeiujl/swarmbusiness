import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { quantity } from "../format";
import { CATEGORY_IDS, type ExplainStep, type ValueUnit } from "../types";
import { buildCityModel, explainCategory, explainScore, explainUse, simulateVacancy } from ".";

const { dataset, geometry } = loadDemoFromDisk();
const model = buildCityModel(dataset, geometry);

/** Types a sum into a calculator exactly as it is printed on screen. */
function calculate(worked: string): number {
  const expression = worked
    .replace(/(\d),(?=\d{3})/g, "$1")
    .replace(/\$/g, "")
    .replace(/([\d.]+)%/g, "($1 / 100)")
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/\^/g, "**")
    .replace(/\b(min|max)\(/g, "Math.$1(")
    .replace(/\bln\(/g, "Math.log(");
  expect(expression).toMatch(/^[\d\s.,()+\-*/a-zM]+$/);
  return Function(`"use strict"; return (${expression});`)() as number;
}

/** How far a redone sum may land from the printed one, because its inputs are rounded for display. */
const ROUNDING: Partial<Record<ValueUnit, number>> = {
  money: 100,
  price: 0.02,
  "money-psf": 0.03,
  percent: 0.0002,
  ratio: 0.0002,
  count: 1,
  meters: 2,
  months: 0.1,
  score: 0.15,
};

function expectRedoable(steps: ExplainStep[], where: string) {
  for (const { id, title, lines = [], table, result } of steps) {
    for (const { label, worked, value, unit } of lines) {
      const redone = calculate(worked);
      const slack = Math.abs(value) * 0.004 + (ROUNDING[unit] ?? 0);
      expect(
        Math.abs(redone - value),
        `${where}, ${title}, ${label}: ${worked} = ${redone}, shown as ${quantity(value, unit)}`,
      ).toBeLessThanOrEqual(slack);
    }
    if (table) {
      const added = table.rows.reduce((sum, { values }) => sum + (values.at(-1) ?? 0), 0);
      expect(added, `${where}, ${id} table`).toBeCloseTo(table.total.value, 3);
    }
    /* The answer beside the title is the answer of one of the lines, or of the table. */
    const answers = [...lines.map(({ value }) => value), table?.total.value];
    if (typeof result.value === "number" && answers.some((answer) => answer !== undefined)) {
      expect(
        answers.some((answer) => answer !== undefined && Math.abs(answer - (result.value as number)) < 1e-6),
        `${where}, ${title}: ${result.value} is not worked out`,
      ).toBe(true);
    }
  }
}

function expectTraceable(steps: ExplainStep[]) {
  const seen = new Map<string, number[]>();
  for (const step of steps) {
    for (const input of step.inputs) {
      if (input.source !== "derived" || input.value === null) continue;
      expect(seen.has(input.step ?? ""), `${step.id}: ${input.label} does not say where it comes from`).toBe(true);
    }
    seen.set(step.id, []);
  }
}

describe("how a storefront was calculated", () => {
  it("can be redone with a calculator from what is on screen", () => {
    for (const vacancy of dataset.vacancies.filter((_, i) => i % 4 === 0)) {
      for (const result of simulateVacancy(model, vacancy.id).uses) {
        const steps = explainUse(model, vacancy, result);
        /* A type that is ruled out scores 0 whatever its parts add up to. */
        const redoable = result.viability === "blocked" ? steps.filter(({ id }) => id !== "fit") : steps;
        expectRedoable(redoable, `${vacancy.address}, ${result.use}`);
      }
    }
  });

  it("ends on the figures the simulation reports", () => {
    for (const vacancy of dataset.vacancies.filter((_, i) => i % 4 === 1)) {
      for (const result of simulateVacancy(model, vacancy.id).uses) {
        const steps = Object.fromEntries(
          explainUse(model, vacancy, result).map((step) => [step.id, step.result.value]),
        );
        const shown = (value: number | null) => (value !== null && Number.isFinite(value) ? value : null);
        expect(steps.demand).toBeCloseTo(result.catchment.reachableDemand, 4);
        expect(steps.supply).toBeCloseTo(result.catchment.reachableSupply, 4);
        expect(steps.unmet).toBe(result.catchment.unmetSpend);
        expect(steps.revenue).toBe(result.revenue.base);
        expect(steps.traffic).toBe(result.footTraffic.total);
        expect(steps.rent).toBe(shown(result.rent.ratio));
        expect(steps.payback).toBe(result.economics.paybackMonths);
        expect(steps.uplift).toBe(result.uplift.valueUplift);
        expect(steps.fit).toBe(result.fitScore);
      }
    }
  });

  it("says where every figure comes from", () => {
    const vacancy = model.vacancyById.get("2950-dundas-st-w")!;
    for (const result of simulateVacancy(model, vacancy.id).uses) {
      expectTraceable(explainUse(model, vacancy, result));
    }
  });
});

describe("how a neighborhood was calculated", () => {
  it("can be redone with a calculator from what is on screen", () => {
    for (const { id, name } of dataset.neighborhoods) {
      for (const category of CATEGORY_IDS) {
        const steps = explainCategory(model, id, category);
        expectRedoable(steps, `${name}, ${category}`);
        expectTraceable(steps);
        const results = Object.fromEntries(steps.map((step) => [step.id, step.result.value]));
        const row = model.neighborhoods[id].categories[category];
        expect(results).toMatchObject({
          demand: row.demand,
          supply: row.capacity,
          captured: row.captured,
          gap: row.leakage,
          score: row.score.total,
        });
      }
      expectRedoable(explainScore(model, id), name);
    }
  });
});
