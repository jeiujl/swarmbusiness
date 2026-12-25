import type { Tapback } from "@/lib/sim/types";
import { dot, line, type Paint, type Pen } from "./pen";

/*
 * The six reactions as shapes in a 28 by 28 box, the same drawings the phone
 * uses. Emoji would look different on every device, and the server has none.
 */

const FIST =
  "M8.3 12.7c2.3-1.1 3.9-3.5 4.5-6.6.4-2.1 1-3.5 2.7-3.5 2.1 0 2.9 2 2.6 4.3-.2 1.3-.6 2.5-1.1 3.6h5.2c1.7 0 2.8 1.1 2.8 2.5 0 1-.5 1.8-1.3 2.2.8.5 1.2 1.3 1.1 2.2-.1 1.1-.8 1.9-1.7 2.2.5.6.6 1.3.4 2.1-.2.9-.9 1.5-1.8 1.7.1 1.7-1.1 2.5-2.9 2.5h-5.3c-2.2 0-3.7-.7-5.2-1.5V12.7Z";
const CUFF = "M3.5 13.7c0-.7.5-1.2 1.2-1.2h3.6v12.7H4.7c-.7 0-1.2-.5-1.2-1.2V13.7Z";
const FINGERS = "M17 10.5h-2.2M23.6 15.2h-4.5M23 19.6h-4M21.6 23.4h-3.3";
const HEART = "M14 25.2C7.9 21 2.7 16.7 2.7 10.9c0-3.7 2.7-6.5 6.1-6.5 2.2 0 4.1 1.1 5.2 3 1.1-1.9 3-3 5.2-3 3.4 0 6.1 2.8 6.1 6.5 0 5.8-5.2 10.1-11.3 14.3Z";
const STROKE_OF_ALARM = "M-3.1 3.2c-.2-1.9 1.2-3.2 3.1-3.2s3.3 1.3 3.1 3.2l-1.3 11.2c-.1 1-.8 1.7-1.8 1.7s-1.7-.7-1.8-1.7L-3.1 3.2Z";
const HOOK = "M8.2 8.7c.2-3.1 2.6-5 6-5 3.5 0 5.9 1.9 5.9 4.9 0 4.2-5.7 4.3-5.7 8.3";

const blend = (top: string, bottom: string): Paint => ({ top, bottom, y0: 2, y1: 26 });

function fist(pen: Pen, paint: Paint, edge: string) {
  pen.fill(CUFF, paint);
  pen.fill(FIST, paint);
  pen.stroke(FINGERS, edge, 0.95);
}

/** The letters HA, `h` tall, from the top left. */
function ha(pen: Pen, h: number, color: string) {
  const [w, gap, middle] = [h * 0.7, h * 0.3, h * 0.55];
  pen.stroke(line([[0, 0], [0, h]]) + line([[w, 0], [w, h]]) + line([[0, middle], [w, middle]]), color, h * 0.29);
  const from = w + gap;
  pen.stroke(line([[from, h], [from + w * 0.55, 0], [from + w * 1.1, h]]) + line([[from + w * 0.24, h * 0.72], [from + w * 0.86, h * 0.72]]), color, h * 0.29);
}

export function tapback(pen: Pen, which: Tapback) {
  switch (which) {
    case "heart":
      return pen.fill(HEART, blend("#ff9ad5", "#ff57ad"));
    case "like":
      return pen.at({ x: 14, y: 14, turn: -6 }, () => pen.at({ x: -14, y: -14 }, () => fist(pen, blend("#ffdc5e", "#fcb52b"), "#d78a10")));
    case "dislike":
      return pen.at({ x: 14, y: 14, turn: 6, flip: true }, () => pen.at({ x: -14, y: -14 }, () => fist(pen, blend("#f79a2a", "#ffcf57"), "#cf7210")));
    case "laugh":
      pen.at({ x: 4.6, y: 4.6, turn: -7 }, () => ha(pen, 8.4, "#2ba9f5"));
      return pen.at({ x: 8.6, y: 17.2, turn: 5 }, () => ha(pen, 6.8, "#1ea4f4"));
    case "emphasize":
      for (const [x, turn] of [[8.8, 5], [19.4, 8]]) {
        pen.at({ x, y: 2.1, turn }, () => {
          pen.fill(STROKE_OF_ALARM, blend("#ff8f86", "#f2473f"));
          pen.fill(dot(0, 20.8, 2.8), "#f2473f");
        });
      }
      return;
    case "question":
      pen.stroke(HOOK, "#a273f4", 4.3);
      return pen.fill(dot(14.3, 23.4, 2.7), "#9460f0");
  }
}
