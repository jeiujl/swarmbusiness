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

/** The figures in a text as people see it, without their signs and units. */
const figuresIn = (text: string) => (text.match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((figure) => Number(figure.replace(/,/g, "")));

/** Every figure in a sum is on screen before it is used: as an input, in a table, in an earlier answer or in a rule. */
function expectTraceable(steps: ExplainStep[], where: string) {
  const reached = new Set<string>();
  /* Months in a year, days in a year, halving, and the whole of something. */
  const shown = new Set([12, 365, 0.5, 0, 1]);
  const read = (value: number | string | null | undefined, unit: ValueUnit = "text") => {
    const text = typeof value === "number" ? quantity(value, unit) : (value ?? "");
    for (const figure of figuresIn(text)) shown.add(figure);
  };
  for (const { id, formula, inputs, table, lines = [] } of steps) {
    read(formula);
    for (const { label, value, unit, note, source, step } of inputs) {
      read(label);
      read(value, unit);
      read(note);
      if (source === "derived" && value !== null) {
        expect(reached.has(step ?? ""), `${where}, ${id}: ${label} does not say where it comes from`).toBe(true);
      }
    }
    for (const { label, detail, values } of table?.rows ?? []) {
      read(label);
      read(detail);
      values.forEach((value, i) => read(value, table?.columns[i].unit));
    }
    read(table?.total.value, table?.columns.at(-1)?.unit);
    for (const { label, worked, value, unit } of lines) {
      read(label);
      const unknown = figuresIn(worked).filter((figure) => !shown.has(figure));
      expect(unknown, `${where}, ${label}: ${worked}`).toEqual([]);
      read(value, unit);
    }
    reached.add(id);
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
    for (const vacancy of dataset.vacancies.filter((_, i) => i % 4 === 2)) {
      for (const result of simulateVacancy(model, vacancy.id).uses) {
        expectTraceable(explainUse(model, vacancy, result), `${vacancy.address}, ${result.use}`);
      }
    }
  });
});

describe("how a neighborhood was calculated", () => {
  it("can be redone with a calculator from what is on screen", () => {
    for (const { id, name } of dataset.neighborhoods) {
      for (const category of CATEGORY_IDS) {
        const steps = explainCategory(model, id, category);
        expectRedoable(steps, `${name}, ${category}`);
        expectTraceable(steps, `${name}, ${category}`);
        const results = Object.fromEntries(steps.map((step) => [step.id, step.result.value]));
        const row = model.neighborhoods[id].categories[category];
        expect(results).toMatchObject({
          demand: row.demand,
          supply: row.capacity,
          captured: row.captured,
          gap: row.leakage,
          score: row.score.total,
        });
        const listed = model.neighborhoods[id].missing.find((entry) => entry.category === category);
        if (listed) expect(Math.floor(results.room as number)).toBe(listed.stores);
      }
      expectRedoable(explainScore(model, id), name);
      expectTraceable(explainScore(model, id), name);
    }
  });
});
