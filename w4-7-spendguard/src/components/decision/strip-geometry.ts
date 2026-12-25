import { RULES } from "@/lib/policy/rules";
import type { CheckStatus } from "@/lib/types";

/** Pixel sizes of the policy strip on a table row. The large strip is the same drawing at three times the size. */
export const TICK_WIDTH = 4;
export const TICK_GAP = 3;
/** Extra space where the rule group changes: 3 vendor, 2 scope, 3 money, 2 pattern, 2 context. */
export const GROUP_GAP = 3;
export const STRIP_HEIGHT = 16;

/** Height carries the status as well as color. A check that is off or cannot apply is a dot, not a tick. */
export const TICK_HEIGHT: Record<CheckStatus, number> = { pass: 6, review: 11, deny: 16, off: 2, na: 2 };

export const TICK_FILL: Record<CheckStatus, string> = {
  pass: "fill-tick",
  review: "fill-review",
  deny: "fill-deny",
  off: "fill-tick",
  na: "fill-tick",
};

/** Left edge of each tick, in rule order. */
export const TICK_X: readonly number[] = RULES.map((_, index) => {
  const groupsBefore = RULES.slice(1, index + 1).filter((rule, i) => rule.group !== RULES[i].group).length;
  return index * (TICK_WIDTH + TICK_GAP) + groupsBefore * GROUP_GAP;
});

export const STRIP_WIDTH = TICK_X[TICK_X.length - 1] + TICK_WIDTH;

/** One tick as an SVG rect: `x` is its column's left edge and `base` the line it stands on, at any scale. */
export function tickShape(status: CheckStatus, x: number, base: number, scale = 1) {
  const height = TICK_HEIGHT[status] * scale;
  const dot = status === "off" || status === "na";
  const width = dot ? height : TICK_WIDTH * scale;
  return { x: x + (TICK_WIDTH * scale - width) / 2, y: base - height, width, height, rx: dot ? height / 2 : scale / 2 };
}
