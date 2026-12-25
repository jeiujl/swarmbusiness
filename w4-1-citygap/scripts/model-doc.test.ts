import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  CATEGORIES,
  CONDITION_LABELS,
  FRONTAGE_LABELS,
  SEGMENTS,
  USES,
} from "../src/lib/catalog";
import { ASSUMPTIONS, buildCityModel, FIT_LABELS, SCORE_LABELS } from "../src/lib/engine";
import type { SegmentId } from "../src/lib/types";
import { loadDemoFromDisk } from "./load-demo";
import { MODEL_DOC, withWorkedExample } from "./model-doc";

const doc = readFileSync(MODEL_DOC, "utf8");

/** What the star in a setting's name stands for, by the words that head the row. */
const ROWS: [prefix: string, labels: Record<string, string>][] = [
  ["categories.", labelsOf(CATEGORIES)],
  ["uses.(type).competesWith.", labelsOf(SEGMENTS)],
  ["uses.", labelsOf(USES)],
  ["segmentCapacity.", labelsOf(SEGMENTS)],
  ["frontage.", FRONTAGE_LABELS],
  ["condition.", CONDITION_LABELS],
  ["score.", SCORE_LABELS],
  ["fit.", FIT_LABELS],
];

function labelsOf(definitions: Record<string, { label: string }>): Record<string, string> {
  return Object.fromEntries(Object.entries(definitions).map(([id, { label }]) => [id, label]));
}

/** Every setting in the document's tables, by its path in assumptions.ts. */
function settingsInDoc(): Record<string, number> {
  const settings: Record<string, number> = {};
  const read = (path: string, cell: string) => {
    const value = numberIn(cell);
    if (value !== null) settings[path] = value;
  };
  for (const [header, , ...rows] of tables(doc)) {
    for (const row of rows) {
      const own = settingNamed(row[0]);
      if (own) read(own, row[1]);
      header.forEach((heading, i) => {
        const path = settingNamed(heading);
        if (path) read(pathFor(path, row[0]), row[i]);
      });
    }
  }
  return settings;
}

function tables(markdown: string): string[][][] {
  return markdown
    .split(/\n(?!\|)/)
    .map((block) => block.split("\n").filter((line) => line.startsWith("|")))
    .filter((lines) => lines.length > 2)
    .map((lines) => lines.map((line) => line.slice(1, -1).split(" | ").map((cell) => cell.trim())));
}

/** The name in code type under a label, for example "`worker.workdays`". */
function settingNamed(cell: string): string | undefined {
  return /<br>`([\w.*()-]+)`/.exec(cell)?.[1];
}

function pathFor(path: string, rowLabel: string): string {
  const labels = ROWS.find(([prefix]) => path.startsWith(prefix))?.[1] ?? {};
  const id = Object.keys(labels).find((key) => labels[key] === rowLabel);
  if (!id) throw new Error(`docs/MODEL.md: nothing under ${path} is called "${rowLabel}"`);
  const type = path.includes("(type)") ? CATEGORIES[SEGMENTS[id as SegmentId].category].use : "";
  return path.replace("(type)", type).replace("*", id);
}

/** "$3,200,000", "88%", "30 points", "−0.15" or "450 sq ft" as the model writes it. */
function numberIn(cell: string): number | null {
  const [, minus, digits, unit] = /(−?)\$?(\d[\d,]*(?:\.\d+)?)(%| points)?/.exec(cell) ?? [];
  if (!digits) return null;
  return rounded((minus ? -1 : 1) * Number(digits.replaceAll(",", "")) * (unit ? 0.01 : 1));
}

const rounded = (value: number) => Number(value.toPrecision(12));

/** Every number in the settings, by its path. */
function flatten(value: unknown, path = ""): Record<string, number> {
  if (typeof value === "number") return { [path]: rounded(value) };
  if (typeof value !== "object" || value === null) return {};
  return Object.assign(
    {},
    ...Object.entries(value).map(([key, inner]) => flatten(inner, path ? `${path}.${key}` : key)),
  );
}

describe("docs/MODEL.md", () => {
  it("lists every assumption with the value the model uses", () => {
    expect(settingsInDoc()).toEqual(flatten(ASSUMPTIONS));
  });

  it("repeats settings correctly in its sentences", () => {
    const { score, viability } = ASSUMPTIONS;
    const percent = (share: number) => `${Math.round(share * 100)}%`;
    for (const sentence of [
      `together they are ${Math.round((score.weights.leakage + score.weights.competition) * 100)} points`,
      `until supply is ${percent(score.ranges.competition.from - 1)} above demand`,
      `fit-out ÷ ${viability.strongPayback} × 12`,
      `healthy top × ${percent(viability.rentStretch)} and ${viability.workablePayback} months`,
      `the fit-out is repaid in ${viability.strongPayback} months`,
      `the fit-out is repaid in ${viability.workablePayback} months and rent takes no more than ${percent(viability.rentStretch)} of the healthy top`,
    ]) {
      expect(doc).toContain(sentence);
    }
  });

  it("works through the example with the figures the app shows", () => {
    const { dataset, geometry } = loadDemoFromDisk();
    const current = withWorkedExample(doc, buildCityModel(dataset, geometry));
    expect(doc === current, "Run `npm run calibrate -- --write-docs` to redo the worked example.").toBe(true);
  });
});
