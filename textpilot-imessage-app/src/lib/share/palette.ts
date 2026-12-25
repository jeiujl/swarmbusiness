/*
 * Colours for the pictures. A canvas and a server-made image can't read CSS
 * variables, so these repeat the tokens in globals.css and must stay in step.
 */

export type PosterTheme = "light" | "dark";

export type Palette = {
  theme: PosterTheme;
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
  /** Lighter paper that lies on a card: a slip, a tile, a page. */
  paper: string;
  /** Hairlines on a card. */
  rule: string;
  /** Shapes on a card that are waiting to be filled in. */
  hollow: string;
  /** A message that hasn't been sent, and the ink on it. */
  tint: string;
  onTint: string;
  blue: string;
  green: string;
  /** The green for words. The other one is for shapes. */
  good: string;
  orange: string;
  red: string;
  /** The grey circle behind someone's initials. */
  faceTop: string;
  faceBottom: string;
};

export const PALETTE: Record<PosterTheme, Palette> = {
  light: {
    theme: "light",
    ground: "#ffffff",
    ink: "#1d1d1f",
    dim: "#6e6e73",
    blueTop: "#56c0fb",
    blueBottom: "#0a88ff",
    onBlue: "#ffffff",
    gray: "#e9e9eb",
    onGray: "#000000",
    quiet: "#5f5f64",
    paper: "#ffffff",
    rule: "#d0d0d4",
    hollow: "#a5a5ab",
    tint: "#e6f3ff",
    onTint: "#0062bd",
    blue: "#0088ff",
    green: "#34c759",
    good: "#17712f",
    orange: "#ff8d28",
    red: "#d70015",
    faceTop: "#a3a9b8",
    faceBottom: "#7d8494",
  },
  dark: {
    theme: "dark",
    ground: "#000000",
    ink: "#f5f5f7",
    dim: "#a1a1a6",
    blueTop: "#3fb2fa",
    blueBottom: "#0a7ff5",
    onBlue: "#ffffff",
    gray: "#26262a",
    onGray: "#ffffff",
    quiet: "#aeaeb4",
    paper: "#3a3a3e",
    rule: "#444449",
    hollow: "#8f8f96",
    tint: "#001d33",
    onTint: "#5cb8ff",
    blue: "#0091ff",
    green: "#30d158",
    good: "#3ddc68",
    orange: "#ff9230",
    red: "#ff7a75",
    faceTop: "#8a90a0",
    faceBottom: "#626877",
  },
};

const channel = (hex: string, at: number) => parseInt(hex.slice(at, at + 2), 16);

/** Blends two hex colours: 0 is the first, 1 the second. */
export function mix(a: string, b: string, amount: number): string {
  const t = Math.max(0, Math.min(1, amount));
  const at = (i: number) => Math.round(channel(a, i) + (channel(b, i) - channel(a, i)) * t);
  return `#${[1, 3, 5].map((i) => at(i).toString(16).padStart(2, "0")).join("")}`;
}
