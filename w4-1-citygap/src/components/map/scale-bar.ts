import { METERS_PER_UNIT } from "@/lib/geo";

export interface ScaleBar {
  meters: number;
  /** Length on screen in pixels. */
  width: number;
}

/** The longest round distance (1, 2 or 5 times a power of ten) that fits in `maxWidth` pixels. */
export function scaleBar(scale: number, maxWidth: number): ScaleBar {
  const longest = (maxWidth / scale) * METERS_PER_UNIT;
  const power = 10 ** Math.floor(Math.log10(longest));
  const meters = ([5, 2, 1].find((lead) => lead * power <= longest) ?? 1) * power;
  return { meters, width: (meters / METERS_PER_UNIT) * scale };
}
