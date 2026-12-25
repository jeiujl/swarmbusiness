/**
 * Chart geometry with no DOM in it, so a chart on screen and the same chart in a
 * PDF or an HTML file are drawn from the same numbers.
 */

/** Maps a value to a position. */
export function linear([d0, d1]: [number, number], [r0, r1]: [number, number]) {
  const perUnit = d1 === d0 ? 0 : (r1 - r0) / (d1 - d0);
  return (value: number) => r0 + (value - d0) * perUnit;
}

const STEPS = [1, 2, 2.5, 5, 10];

/**
 * Round values that cover the data: 0, 20, 40, 60. The first and last are the
 * ends of the axis, so nothing is ever drawn outside it.
 */
export function ticksFor(low: number, high: number, count = 3): number[] {
  const span = high - low || Math.abs(high) || 1;
  const raw = span / count;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = power * STEPS.find((s) => s * power >= raw * 0.999)!;
  const first = Math.floor(low / step + 1e-9);
  const last = Math.max(first + 1, Math.ceil(high / step - 1e-9));
  // Whole multiples of the step, tidied, so that 0.1 + 0.2 never reaches a label.
  return Array.from({ length: last - first + 1 }, (_, i) => Number(((first + i) * step).toPrecision(12)));
}

/** Middle of each of a number of equal slots. */
export const centres = (count: number, [from, to]: [number, number]): number[] => {
  const slot = (to - from) / Math.max(1, count);
  return Array.from({ length: count }, (_, i) => from + slot * (i + 0.5));
};

/** A line through the points that exist. A gap in the data stays a gap. */
export function linePath(points: ({ x: number; y: number } | null)[]): string {
  let pen = false;
  return points
    .map((point) => {
      if (!point) {
        pen = false;
        return "";
      }
      const command = `${pen ? "L" : "M"}${point.x.toFixed(1)} ${point.y.toFixed(1)}`;
      pen = true;
      return command;
    })
    .filter(Boolean)
    .join(" ");
}

/** A column with a rounded top standing square on its baseline. */
export function columnPath(x: number, top: number, width: number, baseline: number): string {
  const height = Math.max(0, baseline - top);
  const r = Math.min(4, width / 2, height);
  return [
    `M${x} ${baseline}`,
    `V${top + r}`,
    `Q${x} ${top} ${x + r} ${top}`,
    `H${x + width - r}`,
    `Q${x + width} ${top} ${x + width} ${top + r}`,
    `V${baseline}`,
    "Z",
  ].join(" ");
}

/** Shows every label when they fit, otherwise every second, third and so on. */
export const labelEvery = (longest: number, slot: number): number =>
  Math.max(1, Math.ceil((longest + 10) / Math.max(1, slot)));

const charWidth = (char: string): number => {
  if (/[\d$]/.test(char)) return 8.4;
  if (/[.,\s]/.test(char)) return 3.6;
  return /[%mMwW]/.test(char) ? 11 : 6.9;
};

/** Width of a label at 12px in the app's font, close enough to reserve room for it. Figures are all one width. */
export const textWidth = (text: string): number =>
  Math.ceil([...text].reduce((total, char) => total + charWidth(char), 0));
