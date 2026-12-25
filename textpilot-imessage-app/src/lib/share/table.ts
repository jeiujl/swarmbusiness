import type { ReservationCard } from "@/lib/sim/types";
import { clamp, lerp, ramp, springAt } from "./ease";
import type { PosterTheme } from "./palette";
import { box, dot, fade, type Pen } from "./pen";
import { panorama, shade, turned, type Sheet } from "./sheet";

/*
 * The table on the reservation card, seen from above and laid for exactly as many
 * as are coming. It's the drawing the thread has (cards/TableTop.tsx) and it
 * changes the same way: once it's booked the lights go down and someone lights
 * the candle.
 */

/** The thread's drawing, in points. */
const W = 280;
const H = 148;
const CX = W / 2;
const CY = H / 2;

/** Up to this many people share a round table. */
const ROUND = 6;
/** How far the edge of a round table is from its middle, by how many sit at it, and where they sit. */
const RADIUS = [0, 30, 34, 39, 43, 49, 52];
const ANGLES = [[], [90], [180, 0], [-90, 30, 150], [-140, -40, 40, 140], [-90, -18, 54, 126, 198], [-120, -60, 0, 60, 120, 180]];
/** One place along the side of a long table, and how deep it is. */
const PLACE = 34;
const DEEP = 64;
const CANDLES: Record<number, number[]> = { 3: [-17, 17], 4: [-34, 34], 5: [-51, 0, 51] };

/** Measured from the middle of the table. */
type Seat = { x: number; turn: number; reach: number };
type Table = { w: number; h: number; seats: Seat[]; candles: number[] };

function lay(party: number): Table {
  if (party <= ROUND) {
    const r = RADIUS[party];
    return { w: r * 2, h: r * 2, seats: ANGLES[party].map((a) => ({ x: 0, turn: a - 90, reach: r })), candles: [0] };
  }
  const heads = party % 2 || 2;
  const side = (party - heads) / 2;
  const w = side * PLACE + 34;
  const seats: Seat[] = [];
  for (let i = 0; i < side; i++) {
    const x = (i - (side - 1) / 2) * PLACE;
    seats.push({ x, turn: 180, reach: DEEP / 2 }, { x, turn: 0, reach: DEEP / 2 });
  }
  seats.push({ x: 0, turn: 90, reach: w / 2 });
  if (heads === 2) seats.push({ x: 0, turn: -90, reach: w / 2 });
  return { w, h: DEEP, seats, candles: CANDLES[side] };
}

const ROOM: Record<PosterTheme, { floor: string; board: string; wood: [string, string]; seat: [string, string, string]; steel: string; day: number }> = {
  light: { floor: "#e9dfd0", board: "#8a6a48", wood: ["#c9925f", "#98623a"], seat: ["#55604f", "#6d7a66", "#434c3e"], steel: "#8f8c88", day: 1 },
  dark: { floor: "#57483a", board: "#1c120a", wood: ["#a87446", "#744727"], seat: ["#3b4437", "#4c5747", "#2d342a"], steel: "#b9b5af", day: 0.4 },
};

const OUTSIDE = box(-W, -W, 2 * W, 2 * W);

/** Oak boards, each a slightly different tone, with the joints staggered. */
function floor(pen: Pen, tone: string, line: string) {
  const deep = 24.7;
  pen.fill(box(0, 0, W, H), tone);
  [0.05, 0, 0.09, 0.03, 0.11, 0.02].forEach((stain, i) => {
    const [y, joint] = [i * deep, [62, 196, 24, 148, 232, 96][i]];
    if (stain) pen.fill(box(0, y, W, deep), fade(line, stain));
    pen.fill(box(0, y, W, 0.8), fade(line, 0.2));
    pen.fill(box(joint, y, 0.8, deep), fade(line, 0.2));
    pen.fill(box(joint, y, [78, 60, 92, 70, 48, 84][i], deep), fade(line, 0.045));
  });
}

/** Darkness that is deepest in the corners. */
function dusk(pen: Pen, alpha: number, stops: [number, string, number][]) {
  pen.at({ x: CX, y: CY, stretch: H / W, alpha }, () => pen.fill(OUTSIDE, { around: [0, 0], reach: W / 2, stops }));
}

/** A plate, a napkin, a fork, a knife and a glass. */
function setting(pen: Pen, steel: string) {
  pen.fill(dot(0, 0, 11), { around: [-2.2, -4], reach: 17.6, stops: [[0.45, "#ffffff"], [1, "#e2dcd2"]] });
  pen.fill(dot(0, 0, 7.6), "#fffdfa");
  pen.stroke(dot(0, 0, 7.6), "#d4ccbf", 0.7);
  pen.at({ turn: -14 }, () => {
    pen.fill(box(-2.5, -7.2, 5, 14.4, 0.9), "#d98f6c");
    pen.fill(box(0.3, -7.2, 2.2, 14.4, 0.9), "#c67a57");
    pen.fill(box(-3, -1.1, 6, 2.4, 0.7), "#e8e3da");
  });
  pen.stroke("M-14.4 -5.8v3a1.5 1.5 0 0 0 3 0v-3M-12.9 -1.3V6.4", steel, 1);
  pen.stroke("M13.2 6.4v-6.2c1.3 -1.6 1.2 -4.3 0 -6.2v6.2", steel, 1.2);
  pen.fill(dot(9.4, -9.6, 2.7), "#eaf3f69e");
  pen.stroke(dot(9.4, -9.6, 2.7), "#ffffff", 0.8);
}

/** Draws something at every seat, a little way in from the edge of the table, facing the way they do. */
type Places = (inset: number, draw: () => void) => void;

function chairs(pen: Pen, seat: [string, string, string], pushedIn: number, places: Places) {
  // The window is to the upper left, so every shadow falls the same way, whichever way the chair faces.
  pen.at({ x: 2.5, y: 4.5 }, () => places(pushedIn, () => pen.fill("M-13 -9h26v19l1 8.8h-28l1 -8.8Z", "#1c100633")));
  places(pushedIn, () => {
    pen.fill(box(-12, -8, 24, 22, 7.5), seat[0]);
    pen.fill(box(-9.6, -6, 19.2, 16.4, 6), seat[1]);
    pen.fill(box(-13, 11.4, 26, 5.4, 2.7), seat[2]);
    pen.fill(box(-11.5, 12.1, 23, 1.2, 0.6), "#ffffff24");
  });
}

function wood(pen: Pen, tones: [string, string], w: number, h: number, r: number) {
  const top = box(-w / 2, -h / 2, w, h, r);
  shade(pen, 4 - w / 2, 9 - h / 2, w, h, r, "#2a1808", 0.5, 8);
  pen.at({ clip: top }, () => {
    pen.at({ x: -w / 2, y: -h / 2, stretch: h / w }, () =>
      pen.fill(box(0, 0, w, w), { around: [w * 0.36, w * 0.24], reach: w * 0.95, stops: [[0, tones[0]], [1, tones[1]]] }),
    );
    [-38, -25, -13, 0, 12, 26, 39].forEach((at, i) => {
      const grain = `M${-w / 2 - 4} ${at + (i % 2 ? 3 : -2)}q${w * 0.3} ${i % 2 ? -5 : 4} ${w * 0.55} ${i % 3 ? 1 : -2}t${w * 0.6} ${i % 2 ? 3 : -3}`;
      pen.stroke(grain, fade("#522c12", i % 2 ? 0.1 : 0.17), 1);
    });
    pen.stroke(top, "#ffffff42", 1.2);
  });
}

function candle(pen: Pen) {
  pen.fill(dot(1, 1.9, 5.7), "#2a18084d");
  pen.fill(dot(0, 0, 5.4), "#f7efe2");
  pen.stroke(dot(0, 0, 5.4), "#ffffff", 0.8);
  pen.fill(dot(0, 0, 3.5), "#efe2cb");
  pen.fill(dot(0, 0, 0.8), "#4a3826");
}

function flame(pen: Pen, reach: number) {
  pen.fill(dot(0, 0, reach), { around: [0, 0], reach, stops: [[0, "#fff0c4", 0.95], [0.14, "#ffd27d", 0.6], [0.45, "#ffb04d", 0.2], [1, "#ff9a2e", 0]] });
  pen.fill(dot(0, 0, 3.2), "#fff3cf");
  pen.fill(dot(0, 0, 1.8), "#ffffff");
}

/** Draws the picture along the top of the card, and returns how tall it is. */
export const table = (s: Sheet, card: ReservationCard, was: ReservationCard) =>
  panorama(s, W, H, CY, (shown) => {
    const { pen, since } = s;
    const look = ROOM[s.colors.theme];
    const party = clamp(card.party, 1, 12);
    const { w, h, seats, candles } = lay(party);
    const round = party <= ROUND;

    const booked = (p: number) => turned(s, was.state === "booked", card.state === "booked", p);
    const evening = booked(ramp(since, 0, 0.7));
    // Everyone goes home: the table is cleared and the chairs are pushed in.
    const left = turned(s, was.state === "released", card.state === "released", ramp(since, 0, 0.5));

    // Chairs may run off the edge of the picture. The table itself stays whole.
    const middle = { x: CX, y: CY, scale: Math.min(1, shown / (h + 14)) };
    /** The same thing at every place, this far in from the edge of the table. */
    const places: Places = (inset, draw) => {
      for (const seat of seats) pen.at({ x: seat.x, turn: seat.turn }, () => pen.at({ y: seat.reach - inset }, draw));
    };

    floor(pen, look.floor, look.board);
    // A pale floor goes dark before the table does.
    if (evening > 0) dusk(pen, evening, [[0.3, "#7a4a22", 0.5], [0.7, "#38200f", 0.74], [1, "#1f1007", 0.84]]);
    pen.at(middle, () => {
      chairs(pen, look.seat, 7 * left, places);
      wood(pen, look.wood, w, h, round ? w / 2 : 13);
      pen.at({ alpha: 1 - left }, () => {
        pen.at({ x: 1, y: 2 }, () => places(14.6, () => pen.fill(dot(0, 0, 11.4), "#2a18083d")));
        places(14.6, () => setting(pen, look.steel));
      });
    });
    pen.fill(box(0, 0, W, H), {
      from: [0, 0],
      to: [W, H],
      stops: [[0, "#ffffff", 0.34 * look.day], [0.5, "#ffffff", 0], [0.5, "#23150a", 0], [1, "#23150a", 0.2 * look.day]],
    });
    if (evening > 0) dusk(pen, evening, [[0.15, "#8a4614", 0], [0.6, "#4a250c", 0.26], [1, "#1f1007", 0.5]]);
    pen.at(middle, () => {
      for (const x of candles) {
        pen.at({ x, alpha: 1 - left }, () => candle(pen));
        pen.at({ x, scale: lerp(0.2, 1, booked(springAt(since - 0.26, "bouncy"))), alpha: booked(ramp(since, 0.26, 0.76)) }, () => flame(pen, round ? 74 : 56));
      }
    });
    if (left > 0) pen.fill(box(0, 0, W, H), fade(s.colors.gray, 0.45 * left));
  });
