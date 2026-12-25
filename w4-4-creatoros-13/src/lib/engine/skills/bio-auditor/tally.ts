import type { Rubric } from "../../rubrics";
import { clamp, sum } from "../../text";
import type { Score } from "../../types";

/** Points for one check, and the reason in plain words. */
export interface Grade {
  earned: number;
  note: string;
}

/** Adds up a rubric. A line is the sum of its checks and the total is the sum of its lines, always. */
export function tally<R extends Rubric>(rubric: R, grades: Readonly<Record<string, Grade>>): Score {
  const lines = rubric.map((line) => {
    const checks = line.checks.map((check) => {
      const grade = grades[`${line.id}.${check.id}`];
      return { ...check, earned: clamp(Math.round(grade?.earned ?? 0), 0, check.max), note: grade?.note ?? "" };
    });
    return { id: line.id, label: line.label, max: line.max, earned: sum(checks.map((check) => check.earned)), checks };
  });
  return { total: sum(lines.map((line) => line.earned)), lines };
}

/** A short quote for a note: the words themselves, cut at a word if they run long. */
export function quote(text: string, limit = 44): string {
  const flat = text.replace(/\s+/g, " ").trim().replace(/[.,;:]+$/, "");
  const chars = Array.from(flat);
  if (chars.length <= limit) return `"${flat}"`;
  const cut = chars.slice(0, limit).join("");
  return `"${cut.slice(0, Math.max(cut.lastIndexOf(" "), 12)).replace(/[\s,;:.-]+$/, "")}..."`;
}

/** "a", "a and b", "a, b and c". */
export function listOf(items: readonly string[]): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items.at(-1)}`;
}
