import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import type { FloorOverrides } from "@/lib/desk";
import { plural } from "@/lib/format";
import type { CategoryId, MarginRules, Tier } from "@/lib/types";

/** Changing margin floors: what someone types, what it means, and what is saved. */

/** One floor in the table: "wire.contract". */
export type FloorKey = `${CategoryId}.${Tier}`;

/** The text someone typed over a floor, for the ones they touched. */
export type FloorDraft = Partial<Record<FloorKey, string>>;

export const floorKey = (category: CategoryId, tier: Tier): FloorKey => `${category}.${tier}`;

export function placeOf(key: FloorKey): { category: CategoryId; tier: Tier } {
  const [category, tier] = key.split(".");
  return { category: category as CategoryId, tier: tier as Tier };
}

/** "19%", or "19.5%" when it is not a whole number. */
export const floorLabel = (value: number): string => `${Number((value * 100).toFixed(1))}%`;

const HIGHEST = 0.9;

export type FloorReading = { value: number } | { problem: string };

/** Reads "19", "19.5%", "19,5" or "0.19". */
export function readFloor(text: string, target: number): FloorReading {
  const said = text.replace(/[\s%]/g, "").replace(",", ".");
  if (said === "") return { problem: "Type a number." };
  const number = Number(said);
  if (Number.isNaN(number)) return { problem: `“${text.trim()}” is not a number.` };
  // Nobody keeps a margin of a fifth of a percent: 0.19 is somebody's 19%.
  const points = number > 0 && number < 1 ? number * 100 : number;
  const value = Math.round(points * 10) / 1000;
  if (value < 0 || value > HIGHEST) return { problem: "A floor is between 0% and 90%." };
  if (value > target) {
    return { problem: `The target here is ${floorLabel(target)}, and a floor cannot be above it.` };
  }
  return { value };
}

export interface FloorChange {
  key: FloorKey;
  category: CategoryId;
  tier: Tier;
  from: number;
  to: number;
}

/** The floors a draft would change, and the ones that cannot be saved the way they were typed. */
export function changesIn(
  draft: FloorDraft,
  rules: MarginRules,
): { changes: FloorChange[]; problems: { key: FloorKey; problem: string }[] } {
  const changes: FloorChange[] = [];
  const problems: { key: FloorKey; problem: string }[] = [];
  for (const [key, text] of Object.entries(draft) as [FloorKey, string][]) {
    const { category, tier } = placeOf(key);
    const from = rules[category].floor[tier];
    const read = readFloor(text, rules[category].target[tier]);
    if ("problem" in read) problems.push({ key, problem: read.problem });
    else if (read.value !== from) changes.push({ key, category, tier, from, to: read.value });
  }
  return { changes, problems };
}

/** The rules as they would be with some floors changed. */
export function rulesWith(rules: MarginRules, changes: FloorChange[]): MarginRules {
  const next = { ...rules };
  for (const { category, tier, to } of changes) {
    next[category] = { ...next[category], floor: { ...next[category].floor, [tier]: to } };
  }
  return next;
}

/** What to save: only the floors that differ from the ones we started with. */
export function overridesOf(rules: MarginRules): FloorOverrides {
  const floors: FloorOverrides = {};
  for (const { category, floor } of Object.values(rules)) {
    for (const [tier, value] of Object.entries(floor) as [Tier, number][]) {
      if (value !== DEFAULT_MARGIN_RULES[category].floor[tier]) {
        floors[category] = { ...floors[category], [tier]: value };
      }
    }
  }
  return floors;
}

/** What is said once floors are saved: how many, and how many prices on open orders they stop that nothing stopped before. */
export function floorsSaved(floors: number, stopped: number): { title: string; body: string } {
  const them = floors === 1 ? "it" : "them";
  return {
    title: `${plural(floors, "floor")} saved`,
    body:
      stopped > 0
        ? `${plural(stopped, "price")} on open orders ${stopped === 1 ? "is" : "are"} under ${them} now.`
        : `Open orders are held to ${them} from now on.`,
  };
}

/** Types the original floor over every one that was ever changed. */
export function backToDefaults(rules: MarginRules): FloorDraft {
  const draft: FloorDraft = {};
  for (const { category, floor } of Object.values(rules)) {
    for (const [tier, value] of Object.entries(floor) as [Tier, number][]) {
      const original = DEFAULT_MARGIN_RULES[category].floor[tier];
      if (value !== original) draft[floorKey(category, tier)] = floorLabel(original);
    }
  }
  return draft;
}
