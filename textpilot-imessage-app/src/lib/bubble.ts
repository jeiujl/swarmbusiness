/**
 * Message bubble geometry, measured from iOS 26 Messages at 402pt wide.
 * The DOM version lives in globals.css (.bubble). This one is for canvas
 * (Path2D) and social images (<path d>), and must stay in step with it.
 */
export const BUBBLE = {
  radius: 18.5,
  padX: 14,
  padY: 7.5,
  fontSize: 17,
  lineHeight: 22,
  tracking: -0.34,
  /** How far the tail drops below the bubble. */
  tailDrop: 7.3,
  /** Widest a bubble gets, as a share of the thread's width. */
  maxWidth: 0.74,
  /** Space between bubbles from the same sender, and between senders. */
  gapSame: 4,
  gapOther: 15,
} as const;

export type BubbleSide = "left" | "right";

/**
 * Tail outline as cubic Béziers, in the 24 × 20 box used by .bubble::after,
 * where (24, 12) is the bubble's bottom-right corner. Mirrored for the left side.
 */
const TAIL: readonly (readonly [number, number])[] = [
  [3, 12],
  [5.6, 12.1], [7.3, 13.9], [9.2, 15.6],
  [11.2, 17.3], [13.6, 18.4], [16.3, 19.2],
  [16.9, 19.4], [17.3, 18.8], [16.9, 18.3],
  [15.3, 16.3], [14.2, 14.4], [14.2, 12.2],
  [14.2, 10.6], [16.3, 8.74], [18.2, 6.95],
];

const n = (v: number) => Math.round(v * 100) / 100;

/** SVG path for a bubble whose body occupies x, y, w, h (the tail hangs below). */
export function bubblePath(
  x: number,
  y: number,
  w: number,
  h: number,
  opts: { side?: BubbleSide; tail?: boolean; radius?: number; scale?: number } = {},
): string {
  const { side = "right", tail = true, scale = 1 } = opts;
  const r = Math.min(opts.radius ?? BUBBLE.radius * scale, w / 2, h / 2);
  const R = x + w;
  const B = y + h;

  if (!tail) {
    return `M${n(x + r)} ${n(y)}H${n(R - r)}A${n(r)} ${n(r)} 0 0 1 ${n(R)} ${n(y + r)}V${n(B - r)}A${n(r)} ${n(r)} 0 0 1 ${n(R - r)} ${n(B)}H${n(x + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x)} ${n(B - r)}V${n(y + r)}A${n(r)} ${n(r)} 0 0 1 ${n(x + r)} ${n(y)}Z`;
  }

  // The body and tail are two subpaths that overlap just inside the corner arc.
  // Non-zero winding only fills them as one shape if both run clockwise, so the
  // right-hand tail is walked in reverse.
  const px = (v: number) => n(side === "right" ? R - (24 - v) * scale : x + (24 - v) * scale);
  const py = (v: number) => n(B + (v - 12) * scale);
  const pts = (side === "right" ? [...TAIL].reverse() : TAIL).map(([a, b]) => `${px(a)} ${py(b)}`);
  let tailPath = `M${pts[0]}`;
  for (let i = 1; i < pts.length; i += 3) tailPath += `C${pts[i]} ${pts[i + 1]} ${pts[i + 2]}`;
  tailPath += `L${px(3)} ${py(10.6)}Z`;

  return `${bubblePath(x, y, w, h, { tail: false, radius: r })}${tailPath}`;
}
