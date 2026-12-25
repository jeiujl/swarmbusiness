/** Something that moves: where it is and how fast it's going, in units and units per second. */
export type Mover = { x: number; v: number };

/** Small enough that the stiffest spring here stays accurate through a dropped frame. */
const STEP = 1 / 240;

/** `response` is roughly how long it takes to arrive, in seconds. `damping` of 1 never overshoots. */
export type SpringShape = { response: number; damping: number };

export function advance(m: Mover, to: number, { response, damping }: SpringShape, dt: number) {
  const omega = (2 * Math.PI) / response;
  const steps = Math.max(1, Math.ceil(dt / STEP));
  const h = dt / steps;
  for (let i = 0; i < steps; i++) {
    m.v += (omega * omega * (to - m.x) - 2 * damping * omega * m.v) * h;
    m.x += m.v * h;
  }
}

export const clamp = (n: number, low: number, high: number) => Math.min(high, Math.max(low, n));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0 before `from`, 1 after `to`, eased in between. */
export const ramp = (n: number, from: number, to: number) => {
  const t = clamp((n - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

export const prefersCalm = () => typeof window !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;
