import { spring } from "@/lib/motion";

/*
 * The site's springs as plain functions of time. A clip has no animation loop to
 * lean on: every frame has to know exactly where things are, in any order.
 */

type Feel = keyof typeof spring;

/** How far along a spring is after `t` seconds: 0 before it starts, 1 once it settles, a little over in between. */
export function springAt(t: number, feel: Feel = "smooth"): number {
  if (t <= 0) return 0;
  if (t > 3) return 1;
  const { visualDuration, bounce } = spring[feel];
  // The same mapping motion uses, so a bubble lands here the way it lands in the thread.
  const speed = (2 * Math.PI) / (visualDuration * 1.2);
  const damping = 1 - bounce;
  if (damping >= 1) return 1 - Math.exp(-speed * t) * (1 + speed * t);
  const swing = speed * Math.sqrt(1 - damping * damping);
  return 1 - Math.exp(-damping * speed * t) * (Math.cos(swing * t) + ((damping * speed) / swing) * Math.sin(swing * t));
}

export const clamp = (v: number, low = 0, high = 1) => Math.max(low, Math.min(high, v));

/** 0 to 1 between two moments, eased at both ends. */
export function ramp(t: number, from: number, to: number): number {
  const p = clamp((t - from) / (to - from));
  return p * p * (3 - 2 * p);
}

export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
