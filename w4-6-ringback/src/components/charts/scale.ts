/** One blue ramp for size, lightest first. */
export const RAMP = ["#9db4c9", "#7090ae", "#4a7096", "#2b5278", "#13314f"] as const;

/** A bar that only says how much. Darker than business hours, so nobody takes it for them. */
export const SIZE_FILL = RAMP[3];

/** Whole numbers for the gridlines: from zero to `most` or just past it, five of them at the most. */
export function gridlines(most: number): number[] {
  const top = Math.max(1, most);
  let step = 1;
  for (let size = 1; top / step > 4; size *= 10) {
    step = [1, 2, 5, 10].map((unit) => unit * size).find((unit) => top / unit <= 4) ?? step;
  }
  return Array.from({ length: Math.ceil(top / step) + 1 }, (_, index) => index * step);
}

export interface Shade {
  /** Both ends included. */
  from: number;
  to: number;
  fill: string;
}

/**
 * Up to five shades between one and `most`, evenly spaced. The darkest shade the scale uses always
 * holds the most, and nothing at all is never a shade: it is an empty cell. A scale of one or two steps
 * stops short of the darkest blue, or two calls would look like twenty.
 */
export function shades(most: number): Shade[] {
  if (most < 1) return [];
  const width = Math.ceil(most / RAMP.length);
  const steps = Math.ceil(most / width);
  const darkest = steps < 3 ? RAMP.length - 2 : RAMP.length - 1;
  return Array.from({ length: steps }, (_, index) => {
    const place = steps === 1 ? 0.5 : index / (steps - 1);
    return {
      from: index * width + 1,
      to: Math.min(most, (index + 1) * width),
      fill: RAMP[Math.round(place * darkest)] ?? SIZE_FILL,
    };
  });
}

export function shadeFor(value: number, scale: readonly Shade[]): string | null {
  return scale.find((shade) => value >= shade.from && value <= shade.to)?.fill ?? null;
}
