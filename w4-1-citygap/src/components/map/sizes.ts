/**
 * Sizes of what does not grow with the map. `scale` is in pixels per map unit. They change in small
 * steps, because the browser has to lay a name out again each time its size changes.
 */
const inSteps = (size: number) => Math.round(size * 40) / 40;

const between = (low: number, value: number, high: number) => Math.min(high, Math.max(low, value));

/** Type grows a little as the map comes closer, much more slowly than the map does. */
export function typeScale(scale: number): number {
  return inSteps(between(1, 1 + 0.1 * Math.log2(Math.max(scale, 0.01) / 0.8), 1.3));
}

/** Storefront marks grow a little too, from a dot-sized square to a readable shape. */
export function markScale(scale: number): number {
  return inSteps(between(0.825, 0.825 + 0.16 * Math.log2(scale / 0.45), 1.35));
}

/** Businesses, in pixels: dots from a distance, where the pattern matters, and shapes up close. */
export function businessMarkSize(scale: number): number {
  const [far, near] = [0.4, 5];
  const [dot, shape] = [2.6, 9.5];
  const closeness = Math.log(scale / far) / Math.log(near / far);
  return dot + (shape - dot) * between(0, closeness, 1);
}
