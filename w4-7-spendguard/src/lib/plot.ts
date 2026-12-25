type Range = readonly [from: number, to: number];

/** Maps a value to a place in a drawing. A range without any width puts everything at its start. */
export function linear([fromValue, toValue]: Range, [fromPlace, toPlace]: Range): (value: number) => number {
  const width = toValue - fromValue;
  return (value) => (width === 0 ? fromPlace : fromPlace + ((value - fromValue) / width) * (toPlace - fromPlace));
}

/**
 * Round values from zero up to the first at or above `max`, in at most `steps` steps: 0, 5,000, 10,000, 15,000. For the
 * axis of an amount in cents, where a step is never smaller than one.
 */
export function roundTicks(max: number, steps = 4): number[] {
  if (max <= 0) return [0];
  const least = Math.max(1, max / steps);
  const power = 10 ** Math.floor(Math.log10(least));
  const step = [1, 2, 5, 10].map((factor) => factor * power).find((size) => size >= least) ?? least;
  return Array.from({ length: Math.ceil(max / step) + 1 }, (_, index) => index * step);
}
