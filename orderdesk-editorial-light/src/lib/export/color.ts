/** Works out the inks a company's paper is printed in, from its one accent colour. */

const HEX = /^#[0-9a-f]{6}$/i;
export const isHexColor = (value: string): boolean => HEX.test(value);

const channels = (hex: string): number[] => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

function luminance(hex: string): number {
  const [r, g, b] = channels(hex).map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1 to 21. A string that is not a colour counts as no contrast. */
export function contrast(a: string, b: string): number {
  if (!isHexColor(a) || !isHexColor(b)) return 1;
  const [dark, light] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
}

/** Contrast that text needs on white paper. */
export const READABLE = 4.5;

/** The colour thinned with white, as a printer's tint would be. share is what is left of it. */
export function tint(hex: string, share: number): string {
  const mixed = channels(hex).map((value) => Math.round(255 - (255 - value) * share));
  return `#${mixed.map((value) => value.toString(16).padStart(2, "0")).join("")}`;
}

const INK = "#0f172a";
const SLATE = "#64748b";
const HOUSE_BLUE = "#3450b5";

export interface FormInks {
  /** The accent itself, for the rules at the head and above the total. */
  accent: string;
  /** Totals and other text in the accent. Ink when the accent is too pale to read. */
  strong: string;
  /** Printed labels. Always readable, and always lighter than what is filled in. */
  label: string;
  /** The form's own lines. */
  hairline: string;
}

/**
 * Order forms are printed in one colour and filled in with black. The accent is
 * that one colour: labels and rules take it, the order itself stays in ink.
 */
export function formInks(accent: string): FormInks {
  const color = isHexColor(accent) ? accent.toLowerCase() : HOUSE_BLUE;
  const ratio = contrast(color, "#ffffff");
  const readable = ratio >= READABLE;
  return {
    accent: color,
    strong: readable ? color : INK,
    label: !readable ? SLATE : ratio > 10 ? tint(color, 0.72) : color,
    hairline: tint(color, 0.28),
  };
}
