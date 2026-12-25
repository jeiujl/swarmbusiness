import type { MapPoint } from "@/lib/types";
import type { LabelBox } from "./labels";
import { textWidth } from "./text-width";

/** Lettering for Toronto's water and shore, set by hand like the names on a chart. */
export interface WaterName {
  text: string;
  /** Center of the text in map units. */
  at: MapPoint;
  size: number;
  /** Degrees, to run along the water. */
  angle: number;
  /** Letter spacing in pixels. */
  spacing: number;
  /** Pixels per map unit from which it is shown. */
  from: number;
}

export const WATER_NAMES: readonly WaterName[] = [
  { text: "Lake Ontario", at: [-150, 640], size: 25, angle: 0, spacing: 3, from: 0.12 },
  { text: "Humber River", at: [-458, -86], size: 12, angle: 78, spacing: 0.6, from: 0.8 },
  { text: "Don River", at: [60, 110], size: 12, angle: 60, spacing: 0.6, from: 0.9 },
  { text: "Rouge River", at: [800, -290], size: 12, angle: 60, spacing: 0.6, from: 0.5 },
  { text: "Highland Creek", at: [640, -128], size: 11.5, angle: -14, spacing: 0.4, from: 1.6 },
  { text: "Etobicoke Creek", at: [-716, 180], size: 11.5, angle: 84, spacing: 0.4, from: 1.2 },
  { text: "Black Creek", at: [-352, -130], size: 11.5, angle: 60, spacing: 0.4, from: 1.6 },
  { text: "Humber Bay", at: [-318, 316], size: 13, angle: 0, spacing: 0.8, from: 0.55 },
  { text: "Toronto Islands", at: [-96, 420], size: 12, angle: 0, spacing: 0.4, from: 0.9 },
  { text: "Port Lands", at: [44, 318], size: 12, angle: 0, spacing: 0.4, from: 1 },
];

/** Upright box around a turned name. */
export function waterBox({ text, at, size, angle, spacing, from }: WaterName): LabelBox {
  const length = textWidth(text, size, "serif") + text.length * spacing;
  const turn = (angle * Math.PI) / 180;
  return {
    u: at[0],
    v: at[1],
    dx: 0,
    dy: 0,
    width: Math.abs(length * Math.cos(turn)) + Math.abs(size * Math.sin(turn)),
    height: Math.abs(length * Math.sin(turn)) + Math.abs(size * Math.cos(turn)),
    from,
  };
}
