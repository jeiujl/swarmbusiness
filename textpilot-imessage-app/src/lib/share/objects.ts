import { DAYS, weekday } from "@/lib/sim/clock";
import type { SimTime } from "@/lib/sim/types";
import { ramp, springAt } from "./ease";
import { mix } from "./palette";
import { box, dot, fade } from "./pen";
import { put, tick, type Sheet } from "./sheet";

/* The small things that lie on the cards: a slip of paper, a leaf of the calendar, a clock, a plane. */

/** Pointing right, around its own middle. */
export const PLANE = "M9.4 0c0-.9-1.3-1.4-2.7-1.4H3L-1.5-8.1c-.2-.3-.5-.4-.8-.4h-1.1L-1.3-1.4h-3.6l-1.6-2.4H-8l1 3.8-1 3.8h1.5l1.6-2.4h3.6l-2.1 7.1h1.1c.3 0 .6-.1.8-.4L3 1.4h3.7C8.1 1.4 9.4.9 9.4 0Z";

/** Navy, falling away to the bottom right, at the slant a boarding pass catches the light. */
export const navy = (w: number, h: number) => {
  const [dx, dy] = [0.208, 0.978];
  const half = (w * dx + h * dy) / 2;
  return {
    from: [w / 2 - dx * half, h / 2 - dy * half],
    to: [w / 2 + dx * half, h / 2 + dy * half],
    stops: [[0, "#2b78c5"], [0.46, "#174a86"], [1, "#0d2c52"]],
  } as const;
};

const TOOTH = 8;

/** A slip of paper torn off a roll: a rounded corner at the top, a row of teeth along the bottom. */
export function slip(w: number, h: number, corner: "left" | "right" | "both"): string {
  const [l, r] = [corner === "right" ? 0 : 8, corner === "left" ? 0 : 8];
  const teeth = Math.round(w / TOOTH);
  const step = w / teeth;
  let edge = "";
  for (let i = teeth; i > 0; i--) edge += `L${(i - 0.5) * step} ${h}L${(i - 1) * step} ${h - 4}`;
  return `M0 ${l}${l ? `a${l} ${l} 0 0 1 ${l} ${-l}` : ""}H${w - r}${r ? `a${r} ${r} 0 0 1 ${r} ${r}` : ""}V${h - 4}${edge}Z`;
}

/** A leaf from the Calendar icon: the weekday in red, the date under it. */
export function leaf(s: Sheet, day: SimTime, paper: string) {
  const { pen, colors } = s;
  pen.fill(box(0, 1, 54, 58, 13), fade("#000000", 0.07));
  pen.fill(box(0, 0, 54, 58, 13), paper);
  put(s, DAYS[weekday(day)].slice(0, 3), 27, 7, 14, { face: "semibold", size: 13 }, colors.red, "middle");
  put(s, String(new Date(day).getUTCDate()), 27, 21, 32, { face: "regular", size: 28, track: -0.84 }, colors.onGray, "middle");
}

const BELL = "M28 15.5a9.2 9.2 0 0 0 -9.2 9.2c0 7.4 -3.3 9.5 -3.3 11.5h25c0 -2 -3.3 -4.1 -3.3 -11.5a9.2 9.2 0 0 0 -9.2 -9.2ZM24.4 39.6a3.7 3.7 0 0 0 7.2 0Z";

/** A clock set to when you'll hear about it. With no time to show, a bell. When it's done, a tick. */
export function dial(s: Sheet, at: SimTime | undefined, over: number) {
  const { pen, colors } = s;
  pen.fill(dot(28, 28, 28), colors.paper);
  if (at === undefined) pen.fill(BELL, colors.orange);
  else {
    for (let i = 0; i < 12; i++) {
      const big = i % 3 === 0;
      pen.at({ x: 28, y: 28, turn: i * 30 }, () => pen.stroke(big ? "M0 -23.4v4.2" : "M0 -23.2v2.4", big ? colors.onGray : mix(colors.paper, colors.onGray, 0.4), big ? 2 : 1.3));
    }
    const minutes = Math.round(at / 60_000) % 720;
    pen.at({ x: 28, y: 28, turn: minutes / 2 }, () => pen.stroke("M0 0V-11.6", colors.onGray, 3.6));
    pen.at({ x: 28, y: 28, turn: minutes * 6 }, () => pen.stroke("M0 0V-18.2", colors.onGray, 2.6));
    pen.fill(dot(28, 28, 2.9), colors.orange);
  }
  pen.at({ x: 28, y: 28, scale: springAt(over, "bouncy") }, () => {
    pen.fill(dot(0, 0, 28), colors.green);
    pen.stroke(tick(ramp(over, 0.2, 0.5), [[-10.5, 0.8], [-3.3, 8.1], [10.7, -7.9]]), "#ffffff", 4.6);
  });
}
