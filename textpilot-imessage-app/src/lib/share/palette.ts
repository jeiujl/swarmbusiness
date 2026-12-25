/*
 * Colours for the pictures. A canvas and a server-made image can't read CSS
 * variables, so these repeat the tokens in globals.css and must stay in step.
 */

export type PosterTheme = "light" | "dark";

export type Palette = {
  /** Paper. */
  ground: string;
  ink: string;
  /** Quieter text on the paper. */
  dim: string;
  /** The two ends of the sent bubble's blue. */
  blueTop: string;
  blueBottom: string;
  onBlue: string;
  /** Replies, and the cards that come with them. */
  gray: string;
  onGray: string;
  /** Quieter text on a card. A little stronger than iOS uses, to stay readable once it is thumbnail size. */
  quiet: string;
  /** Things that sit on a card, and things that sit on those. */
  raised: string;
  plate: string;
  /** Someone else's words, inside a card. */
  reply: string;
  rule: string;
  /** Shapes on a card that are waiting to be filled in. */
  hollow: string;
  green: string;
  orange: string;
  red: string;
  yellow: string;
};

export const PALETTE: Record<PosterTheme, Palette> = {
  light: {
    ground: "#ffffff",
    ink: "#1d1d1f",
    dim: "#6e6e73",
    blueTop: "#56c0fb",
    blueBottom: "#0a88ff",
    onBlue: "#ffffff",
    gray: "#e9e9eb",
    onGray: "#000000",
    quiet: "#5f5f64",
    raised: "#ffffff",
    plate: "#f2f2f7",
    reply: "#d1d1d6",
    rule: "#d3d3d8",
    hollow: "#aeaeb5",
    green: "#34c759",
    orange: "#ff8d28",
    red: "#ff383c",
    yellow: "#ffcc00",
  },
  dark: {
    ground: "#000000",
    ink: "#f5f5f7",
    dim: "#a1a1a6",
    blueTop: "#3fb2fa",
    blueBottom: "#0a7ff5",
    onBlue: "#ffffff",
    gray: "#26262a",
    onGray: "#ffffff",
    quiet: "#aeaeb4",
    raised: "#3a3a3f",
    plate: "#d1d1d6",
    reply: "#55555b",
    rule: "#3d3d42",
    hollow: "#6c6c73",
    green: "#30d158",
    orange: "#ff9230",
    red: "#ff4245",
    yellow: "#ffd600",
  },
};

const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);

/** Blends two hex colours: 0 is the first, 1 the second. */
export function mix(a: string, b: string, amount: number): string {
  const t = Math.max(0, Math.min(1, amount));
  const at = (i: number) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t);
  return `#${[1, 3, 5].map((i) => at(i).toString(16).padStart(2, "0")).join("")}`;
}
