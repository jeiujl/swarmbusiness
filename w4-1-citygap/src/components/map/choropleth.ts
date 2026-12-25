import { CATEGORIES } from "@/lib/catalog";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import type { MapMetric } from "@/lib/state";
import type { CategoryId } from "@/lib/types";

/** How each neighborhood is coloured for the metric on the map, and the legend that explains it. */

export type MetricCategory = CategoryId | "all";

interface MetricDef {
  label: string;
  /** One line under the control that says what the colour means. */
  hint: string;
  ramp: "heat" | "tone";
  /** Opportunity and leakage can be narrowed to one spending category. */
  byCategory: boolean;
  /** Whole steps, as printed: points, per cent, thousands of dollars, people. */
  value: (model: CityModel, id: string, category: MetricCategory) => number;
  format: (value: number) => string;
}

export const METRICS: Record<MapMetric, MetricDef> = {
  opportunity: {
    label: "Opportunity score",
    hint: "0 to 100. Higher means more local demand that no shop serves yet.",
    ramp: "heat",
    byCategory: true,
    value: (model, id, category) => {
      const area = model.neighborhoods[id];
      return Math.round((category === "all" ? area : area.categories[category]).score.total);
    },
    format: format.score,
  },
  leakage: {
    label: "Leakage",
    hint: "Share of residents' and workers' spending that goes to shops somewhere else.",
    ramp: "heat",
    byCategory: true,
    value: (model, id, category) => {
      const area = model.neighborhoods[id];
      return Math.round(
        (category === "all" ? area.totals : area.categories[category]).leakage * 100,
      );
    },
    format: (value) => format.percent(value / 100),
  },
  income: {
    label: "Median household income",
    hint: "Before tax, per household and year.",
    ramp: "tone",
    byCategory: false,
    value: (model, id) =>
      Math.round((model.neighborhoodById.get(id)?.medianHouseholdIncome ?? 0) / 1000),
    format: (value) => format.money(value * 1000),
  },
  population: {
    label: "Population",
    hint: "Residents in each neighborhood.",
    ramp: "tone",
    byCategory: false,
    value: (model, id) => model.neighborhoodById.get(id)?.population ?? 0,
    format: format.integer,
  },
};

export const METRIC_IDS = Object.keys(METRICS) as MapMetric[];

/** "Opportunity score for groceries" */
export function metricTitle(metric: MapMetric, category: MetricCategory): string {
  const { label, byCategory } = METRICS[metric];
  return byCategory && category !== "all" ? `${label} for ${CATEGORIES[category].phrase}` : label;
}

/** The multiple of the largest round step that lies between two limits, nearest to the target. */
function roundest(target: number, low: number, high: number): number {
  for (let power = Math.ceil(Math.log10(Math.max(1, high))); power >= 0; power--) {
    for (const lead of [5, 2, 1]) {
      const step = lead * 10 ** power;
      const nearest = Math.round(target / step) * step;
      if (nearest >= low && nearest <= high) return nearest;
    }
  }
  return Math.min(high, Math.max(low, Math.round(target)));
}

/** How far a break may move towards its neighbours to land on a round number. */
const ROUNDING_ROOM = 0.35;

/**
 * Splits whole numbers into classes of similar size and returns where each class after the first
 * begins. Breaks move to round numbers. Every class has members, so there are fewer classes when
 * there are fewer different values.
 */
export function pickBreaks(values: readonly number[], classCount = 5): number[] {
  const breaks: number[] = [];
  let rest = values.slice().sort((a, b) => a - b);
  for (let left = classCount; left > 1; left--) {
    const distinct = [...new Set(rest)];
    const classes = Math.min(left, distinct.length);
    if (classes < 2) break;
    const at = (share: number) => rest[Math.min(rest.length - 1, Math.floor(share * rest.length))];
    const target = Math.max(distinct[1], at(1 / classes));
    const next = Math.max(target, classes > 2 ? at(2 / classes) : distinct[distinct.length - 1]);
    const low = Math.max(distinct[0] + 1, target - (target - distinct[0]) * ROUNDING_ROOM);
    const high = Math.min(
      distinct[distinct.length - classes + 1],
      target + (next - target) * ROUNDING_ROOM,
    );
    const start = roundest(Math.min(target, high), Math.min(low, high), high);
    breaks.push(start);
    rest = rest.filter((value) => value >= start);
  }
  return breaks;
}

export type RampStep = 1 | 2 | 3 | 4 | 5;

/** Spreads fewer than five classes over the whole ramp, so the extremes keep their colours. */
function rampStep(index: number, classCount: number): RampStep {
  return (classCount === 1 ? 3 : 1 + Math.round((index * 4) / (classCount - 1))) as RampStep;
}

export interface MapClass {
  step: RampStep;
  /** Real smallest and largest values the class covers, already rounded for print. */
  from: number;
  to: number;
  areaIds: string[];
}

export interface Choropleth {
  metric: MapMetric;
  category: MetricCategory;
  title: string;
  ramp: MetricDef["ramp"];
  classes: MapClass[];
  /** Neighborhoods that already have enough shops in the chosen category. */
  full: string[];
  /** CSS colour for each neighborhood. */
  fill: Record<string, string>;
}

export function buildChoropleth(
  model: CityModel,
  metric: MapMetric,
  category: MetricCategory,
): Choropleth {
  const def = METRICS[metric];
  const shown = def.byCategory ? category : "all";
  const ids = model.dataset.neighborhoods.map((area) => area.id);
  const full =
    shown === "all"
      ? []
      : ids.filter((id) => model.neighborhoods[id].categories[shown].status === "saturated");
  const isFull = new Set(full);
  const values = new Map(
    ids.filter((id) => !isFull.has(id)).map((id) => [id, def.value(model, id, shown)]),
  );

  const all = [...values.values()];
  const breaks = pickBreaks(all);
  const starts = [Math.min(...all), ...breaks];
  const classes =
    all.length === 0
      ? []
      : starts.map((from, i): MapClass => {
          const to = i + 1 < starts.length ? starts[i + 1] - 1 : Math.max(...all);
          return {
            step: rampStep(i, starts.length),
            from,
            to,
            areaIds: [...values].filter(([, v]) => v >= from && v <= to).map(([id]) => id),
          };
        });

  const fill: Record<string, string> = Object.fromEntries(full.map((id) => [id, "var(--sage)"]));
  for (const { step, areaIds } of classes) {
    for (const id of areaIds) fill[id] = `var(--${def.ramp}-${step})`;
  }
  return {
    metric,
    category: shown,
    title: metricTitle(metric, shown),
    ramp: def.ramp,
    classes,
    full,
    fill,
  };
}

/** The coloured map in words, for someone who cannot see it. */
export function describeChoropleth(
  model: CityModel,
  { metric, category, title }: Choropleth,
): string {
  const def = METRICS[metric];
  /* Starting from the ranking settles equal values the way the ranked list does. */
  const ranked = model.ranking
    .map((id) => ({
      name: model.neighborhoodById.get(id)?.name ?? id,
      value: def.value(model, id, category),
    }))
    .sort((a, b) => b.value - a.value);
  const named = (places: typeof ranked) =>
    format.list(places.map(({ name, value }) => `${name} (${def.format(value)})`));
  const highest = `${title}, by neighborhood. Highest in ${named(ranked.slice(0, 3))}`;
  return ranked.length > 3 ? `${highest}, lowest in ${named(ranked.slice(-1))}.` : `${highest}.`;
}

/** "45 to 49", or one number when both ends print the same. */
export function classRange(metric: MapMetric, { from, to }: MapClass): string {
  const [low, high] = [from, to].map(METRICS[metric].format);
  return low === high ? low : `${low} to ${high}`;
}
