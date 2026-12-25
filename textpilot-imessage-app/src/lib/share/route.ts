import type { TrackingCard } from "@/lib/sim/types";
import { clamp, lerp, ramp } from "./ease";
import { mix, type PosterTheme } from "./palette";
import { box, dot, fade, line } from "./pen";
import { panorama, tick, turned, type Sheet } from "./sheet";

/*
 * Where the parcel is: over the bay and into the Mission. The map the thread has
 * (cards/Route.tsx), with the truck on it driving the last few blocks.
 */

const W = 280;
const H = 124;

const MAP: Record<PosterTheme, { land: string; park: string; water: string; street: string; road: string; way: string; ahead: string; rim: string }> = {
  light: { land: "#f1eee6", park: "#cfe6c1", water: "#a9d8ef", street: "#ffffff", road: "#fbdf9b", way: "#0a7cf0", ahead: "#9cc9f7", rim: "#ffffff" },
  dark: { land: "#34363b", park: "#2f4736", water: "#1c3a52", street: "#45484e", road: "#6b5c39", way: "#2e95ff", ahead: "#35597d", rim: "#26282c" },
};

const PARKS = "M0 10h30l2 13H0ZM92 82h12v15H92ZM20 66q14-9 25 2t2 24q-15 8-25-3t-2-23ZM252 78q14-6 28 2v30q-20 2-28-9t0-23Z";
const STREETS =
  "M0 34h100M0 47h88M0 60h64M0 74h22M0 88h20M0 102h60M0 116h148M58 0v124M72 0v124M96 60v64M108 60v64M121 60v64M134 78v46M46 0v34M34 23v24M20 23v43M8 23v101M58 86h92M58 97h98M58 108h94" +
  "M84 48l40-38M94 57l44-42M104 66l42-40M112 74l40-38M96 34l26 27M108 23l27 28M120 11l28 30" +
  "M218 90h62M214 104h66M212 118h68M230 62v62M244 58v66M258 54v70M272 60v64M236 74h44M232 12h48M228 26h52M248 0v40M262 0v40";
const AVENUES = "M83 0v124M0 71h108M131 34L60 10H0M280 30L250 44l-14 34l-8 46";
const FREEWAY = "M131 34Q112 50 108 71t10 53";
const BAY = "M126 0L137 8L152 22l-1 9l5 15l-3 13l7 12l-3 15l9 14l-2 24h45l3-20l6-16l9-11l7-22l7-11l-6-10l-5-34Z";
const ISLAND = "M196 27q4-4 7 0l1 7q-4 3-8 0Z";
const BRIDGE = "M234 43L152 25";

/** Off the bridge, down through the city, and round the last corner. */
const WAY = [[268, 47], [234, 43], [152, 25], [131, 34], [116, 52], [108, 71], [83, 71], [83, 96]] as const;
/** Where on it the truck is while it's still on its way. */
const WAITING = 3;
/** How far through the drive it gets to each corner after that, slowing for the turns. */
const CORNERS = [0, 0.36, 0.51, 0.7, 1];
/** Seconds to the door. */
const DRIVE = 1.1;

/** The way so far, corner by corner, to wherever the truck is. */
function travelled(p: number): (readonly [number, number])[] {
  const leg = CORNERS.findLastIndex((at) => at <= p);
  const passed = WAY.slice(0, WAITING + leg + 1);
  if (leg >= CORNERS.length - 1) return passed;
  const [from, to] = [WAY[WAITING + leg], WAY[WAITING + leg + 1]];
  const q = (p - CORNERS[leg]) / (CORNERS[leg + 1] - CORNERS[leg]);
  return [...passed, [lerp(from[0], to[0], q), lerp(from[1], to[1], q)]];
}

export const route = (s: Sheet, card: TrackingCard, was: TrackingCard) =>
  panorama(s, W, H, 66, () => {
    const { pen, colors, since } = s;
    const look = MAP[colors.theme];
    const there = (p: number) => turned(s, was.state === "delivered", card.state === "delivered", p);
    const way = travelled(there(clamp(since / DRIVE)));
    const arrived = there(ramp(since, DRIVE - 0.08, DRIVE + 0.12));

    pen.fill(box(0, 0, W, H), look.land);
    pen.fill(PARKS, look.park);
    pen.stroke(STREETS, look.street, 1.6);
    pen.stroke(AVENUES, look.street, 3.4);
    pen.stroke(FREEWAY, look.road, 4.6);
    pen.fill(BAY, look.water);
    pen.fill(ISLAND, look.park);
    pen.stroke(BRIDGE, look.road, 6);
    pen.stroke(line(WAY), look.rim, 8);
    pen.stroke(line(WAY), look.ahead, 4.8);
    pen.stroke(line(way), look.way, 4.8);
    pen.fill(dot(268, 47, 4.6), "#ffffff");
    pen.stroke(dot(268, 47, 4.6), look.way, 2.4);

    pen.at({ x: 83, y: 98 }, () => {
      pen.fill(dot(0, 1.4, 13), fade("#000000", 0.14));
      pen.fill(dot(0, 0, 12.4), "#ffffff");
      pen.fill(dot(0, 0, 10.6), mix("#7b7f89", colors.green, arrived));
      pen.at({ alpha: 1 - arrived }, () => pen.stroke("M-5.2 .4L0 -4.6L5.2 .4M-3.7 -.4V4.3h7.4V-.4", "#ffffff", 1.7));
      const written = there(ramp(since, DRIVE + 0.06, DRIVE + 0.34));
      if (written > 0) pen.stroke(tick(written, [[-4.3, 0.5], [-1.1, 3.6], [4.6, -3.3]]), "#ffffff", 2.2);
    });

    const [x, y] = way[way.length - 1];
    pen.at({ x, y, scale: lerp(1, 0.5, arrived), alpha: 1 - arrived }, () => {
      pen.fill(dot(0, 1.6, 14), fade("#000000", 0.16));
      pen.fill(dot(0, 0, 13.2), "#ffffff");
      pen.fill(dot(0, 0, 11.2), look.way);
      pen.fill("M-7 -3.8A1.2 1.2 0 0 1 -5.8 -5H.7A1.2 1.2 0 0 1 1.9 -3.8V3H-7ZM2.9 -2.5h2a1 1 0 0 1 .85 .48L7.2 .3a1 1 0 0 1 .15 .52V3H2.9Z", "#ffffff");
      for (const wheel of [-3.9, 4.5]) {
        pen.fill(dot(wheel, 3.2, 2), "#ffffff");
        pen.stroke(dot(wheel, 3.2, 2), look.way, 1.2);
      }
    });
  });
