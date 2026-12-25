import { spring } from "@/lib/motion";

/** The site's springs written out as CSS easings, so they keep running however busy the page is. */
export type Timing = { duration: number; easing: string };

function bake({ visualDuration, bounce }: { visualDuration: number; bounce: number }): Timing {
  const pull = (2 * Math.PI) / (visualDuration * 1.2);
  const grip = 1 - bounce;
  const swing = pull * Math.sqrt(1 - grip * grip);
  /** How much of the way is left after `t` seconds. */
  const left = (t: number) =>
    bounce > 0
      ? Math.exp(-grip * pull * t) * (Math.cos(swing * t) + ((grip * pull) / swing) * Math.sin(swing * t))
      : Math.exp(-pull * t) * (1 + pull * t);

  const step = 1 / 60;
  const points = [0];
  // Still for four frames running, not just passing through.
  for (let i = 1, still = 0; still < 4 && i < 180; i++) {
    const rest = left(i * step);
    still = Math.abs(rest) < 0.002 ? still + 1 : 0;
    points.push(Number((1 - rest).toFixed(4)));
  }
  points[points.length - 1] = 1;
  return { duration: (points.length - 1) * step * 1000, easing: `linear(${points.join(",")})` };
}

/** Rows making room and closing up. */
export const settle = bake(spring.smooth);
/** A row coming in. */
export const land = bake(spring.bouncy);

export const isCalm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
