/** The three heights of the panel on a phone. */
export const SHEET_LEVELS = ["peek", "half", "full"] as const;
export type SheetLevel = (typeof SHEET_LEVELS)[number];
export type SheetHeights = Record<SheetLevel, number>;

const PEEK = 104;
/** Enough of the map stays in view to see what is selected, and at the top to find the way back. */
const HALF_SHARE = 0.5;
const ABOVE_FULL = 60;

export function sheetHeights(available: number): SheetHeights {
  return {
    peek: Math.min(PEEK, available),
    half: Math.max(PEEK, Math.round(available * HALF_SHARE)),
    full: Math.max(PEEK, available - ABOVE_FULL),
  };
}

export function nearestLevel(heights: SheetHeights, height: number): SheetLevel {
  return SHEET_LEVELS.reduce((best, level) =>
    Math.abs(heights[level] - height) < Math.abs(heights[best] - height) ? level : best,
  );
}
