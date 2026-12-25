/**
 * Shared springs, in Apple's response/bounce terms.
 * `visualDuration` is the perceptual duration, `bounce` is 1 - damping ratio.
 */
export const spring = {
  /** Sheets, drawers, layout settling. */
  smooth: { type: "spring", visualDuration: 0.38, bounce: 0 },
  /** Default for things that respond to a tap. */
  snappy: { type: "spring", visualDuration: 0.28, bounce: 0.15 },
  /** Bubbles arriving, tapbacks landing. */
  bouncy: { type: "spring", visualDuration: 0.36, bounce: 0.3 },
} as const;
