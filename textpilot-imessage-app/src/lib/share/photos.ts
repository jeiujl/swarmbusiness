import { RECEIPT, receiptTotals } from "@/lib/sim/data";
import { money } from "@/lib/sim/text";
import { box, dot, line, type Pen, type Type } from "./pen";
import type { Palette } from "./palette";

/* The two photos in the demo, drawn rather than fetched so they stay sharp at any size. */

const RADIUS = 18.5;

/** Lunch, slightly crooked on the table. */
export function receipt(pen: Pen, colors: Palette, w: number, h: number) {
  pen.at({ clip: box(0, 0, w, h, RADIUS) }, () => {
    pen.fill(box(0, 0, w, h), { top: "#b98a5c", bottom: "#a37547", y0: 0, y1: h });
    for (const y of [0.24, 0.52, 0.8]) pen.fill(box(0, h * y, w, 1), "#8f6439");
    const [x, y, across, down] = [18, 13, w - 36, h - 26];
    const teeth = Array.from({ length: 13 }, (_, i) => [x + across - (i / 12) * across, y + down - (i % 2 ? 3.5 : 0)] as const);
    pen.fill(`${line([[x + 3, y + 4], [x + across + 3, y + 4], ...teeth.map(([a, b]) => [a + 3, b + 4] as const)])}Z`, "#7c5530");
    pen.fill(`${line([[x, y], [x + across, y], ...teeth])}Z`, "#fbfaf7");
    const small: Type = { face: "regular", size: 6.4, track: -0.05 };
    const strong: Type = { face: "semibold", size: 8.6, track: -0.1 };
    const ink = "#3a3733";
    pen.text(RECEIPT.place, x + (across - pen.measure(RECEIPT.place, strong)) / 2, y + 16, strong, ink);
    const shown = RECEIPT.lines.slice(0, 7);
    shown.forEach((item, i) => {
      const at = y + 32 + i * 11.2;
      pen.text(item.name, x + 8, at, small, ink);
      const price = money(item.cents);
      pen.text(price, x + across - 8 - pen.measure(price, small), at, small, ink);
    });
    const end = y + 32 + shown.length * 11.2;
    pen.stroke(line([[x + 8, end - 4], [x + across - 8, end - 4]]), "#b5b0a7", 0.8, [0.1, 2.4]);
    const total = money(receiptTotals().total);
    pen.text("Total", x + 8, end + 9, strong, ink);
    pen.text(total, x + across - 8 - pen.measure(total, strong), end + 9, strong, ink);
  });
  pen.stroke(box(0.4, 0.4, w - 0.8, h - 0.8, RADIUS), colors.rule, 0.8);
}

/** The trail runners, by the side gate. */
export function doorstep(pen: Pen, w: number, h: number) {
  pen.at({ clip: box(0, 0, w, h, RADIUS) }, () => {
    const floor = h * 0.72;
    pen.fill(box(0, 0, w, h), { top: "#dfe6ea", bottom: "#c5d0d6", y0: 0, y1: floor });
    // Fence boards, then the gate standing open a little.
    for (let x = -4; x < w; x += 23) pen.fill(box(x, 12, 21, floor - 12, 3), x > w * 0.5 ? "#6f8f7c" : "#7b9a88");
    pen.fill(box(-4, 34, w + 8, 7), "#5f7d6b");
    pen.fill(box(-4, floor - 26, w + 8, 7), "#5f7d6b");
    pen.fill(dot(w * 0.55, floor - 48, 3.4), "#e9c46a");
    pen.fill(box(0, floor, w, h - floor), { top: "#b9ae9f", bottom: "#a3978a", y0: floor, y1: h });
    const [x, y, across, down] = [w * 0.2, h * 0.5, 78, 50];
    pen.fill(box(x + 6, y + down - 4, across + 6, 9, 4), "#8b8074");
    pen.fill(box(x, y, across, down, 3), { top: "#d9a86c", bottom: "#c8945a", y0: y, y1: y + down });
    pen.fill(box(x + across / 2 - 6, y, 12, down), "#e9c491");
    pen.fill(box(x + 8, y + 26, 20, 14, 1.5), "#fbf8f2");
    pen.stroke(line([[x + 11, y + 31], [x + 24, y + 31]]), "#9a9388", 1.2);
    pen.stroke(line([[x + 11, y + 35], [x + 20, y + 35]]), "#9a9388", 1.2);
  });
}
