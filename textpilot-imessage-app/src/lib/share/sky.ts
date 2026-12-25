import type { BriefingCard } from "@/lib/sim/types";
import { box, dot, down, fade, type Pen, type Stop } from "./pen";
import { panorama, type Sheet } from "./sheet";

/*
 * This morning's sky, over the day's plans. The picture the thread has
 * (cards/Sky.tsx). The left side stays dark enough for white figures.
 */

const W = 280;
const H = 112;

type Weather = BriefingCard["weather"]["icon"];

const AIR: Record<Weather, [string, string]> = {
  sun: ["#1f6cbd", "#3b77b2"],
  fog: ["#3a627f", "#5d7587"],
  cloud: ["#46637e", "#5a7489"],
  rain: ["#33475c", "#4c6377"],
};
const CLOUD = "M18 48a15 15 0 0 1 -2 -29.9A21 21 0 0 1 55.6 14A17 17 0 0 1 78 30a9.5 9.5 0 0 1 -3 18H18Z";

const GLOW: Stop[] = [[0, "#ffffff", 0.9], [0.3, "#ffffff", 0.32], [1, "#ffffff", 0]];
const BANK: Stop[] = [[0, "#eef3f6", 0.95], [0.45, "#e6edf1", 0.6], [1, "#dfe8ed", 0]];

/** Two towers and a cable, standing in the fog. */
const BRIDGE: [string, number][] = [
  ["M192.5 104V46M197.5 104V46M192.5 53h5M192.5 64h5M192.5 77h5", 2.2],
  ["M264 104V54M268 104V54M264 60.5h4M264 70.5h4M264 82h4", 1.8],
  ["M150 88Q176 74 195 46.5Q232 104 266 54.5Q274 66 284 73", 1.2],
  ["M146 92H284", 2.2],
  ["M160 82.5V92M168 77.5V92M176 71V92M184 62V92M204 60V92M212 69V92M220 75V92M228 77.5V92M236 76V92M244 72.5V92M252 67V92M260 61V92M276 67.5V92", 0.7],
];

/** A soft oval, solid in the middle and gone at the edge. */
const bank = (pen: Pen, x: number, y: number, across: number, tall: number, alpha: number) =>
  pen.at({ x, y, stretch: tall / across, alpha }, () => pen.fill(dot(0, 0, across), { around: [0, 0], reach: across, stops: BANK }));

function sun(pen: Pen, x: number, y: number, size: number, reach: number, color: string) {
  pen.fill(dot(x, y, reach), { around: [x, y], reach, stops: GLOW });
  pen.fill(dot(x, y, size), color);
}

export const sky = (s: Sheet, icon: Weather) =>
  panorama(s, W, H, 58, () => {
    const { pen } = s;
    const [high, low] = AIR[icon];
    pen.fill(box(0, 0, W, H), { from: [0, 0], to: [W / 4, H], stops: [[0, high], [1, low]] });
    if (icon === "sun") sun(pen, 224, 42, 17, 86, "#fffbe9");
    if (icon === "fog") {
      sun(pen, 228, 34, 12.5, 74, "#fffaf0");
      bank(pen, 262, 60, 74, 13, 0.7);
      for (const [path, width] of BRIDGE) pen.stroke(path, "#9b4530", width);
      bank(pen, 206, 84, 60, 13, 0.8);
      bank(pen, 270, 90, 86, 20, 1);
      bank(pen, 176, 104, 104, 17, 0.8);
      bank(pen, 252, 110, 110, 24, 1);
    }
    if (icon === "cloud" || icon === "rain") {
      const [top, bottom] = icon === "rain" ? ["#aebccb", "#7e90a3"] : ["#ffffff", "#d5e2ee"];
      pen.at({ x: 168, y: 6, scale: 1.05 }, () => pen.fill(CLOUD, down(top, bottom, 0, 48)));
      pen.at({ x: 226, y: 26, scale: 0.8 }, () => pen.fill(CLOUD, down(top, bottom, 0, 48)));
    }
    if (icon === "rain") {
      const drops = [176, 189, 203, 216, 230, 244, 257, 269].map((x, i) => `M${x} ${62 + (i % 3) * 9}l-3.6 ${11 + (i % 2) * 4}M${x + 4} ${88 + (i % 2) * 7}l-2.6 9`).join("");
      pen.stroke(drops, fade("#dcebfa", 0.72), 1.3);
    }
  });
