import { money } from "@/lib/format";
import type { RoiMonth } from "@/lib/roi";

/** Round numbers from zero to just past `max`, about four of them. */
export function moneyTicks(max: number): number[] {
  if (max <= 0) return [0, 1];
  const rough = max / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5].find((nice) => nice * power >= rough * (1 - 1e-9)) ?? 10) * power;
  const count = Math.ceil(max / step - 1e-9);
  return Array.from({ length: count + 1 }, (_, i) => Number((i * step).toPrecision(12)));
}

const UNITS = [
  [1e12, "T"],
  [1e9, "B"],
  [1e6, "M"],
  [1e3, "K"],
] as const;

/** "$8,000", "$25K", "$1.5M": short enough for the margin of a chart. */
export function tickLabel(value: number): string {
  if (value < 10_000) return money(value);
  const [size, unit] = UNITS.find(([least]) => value >= least) ?? UNITS[3];
  return `$${Number((value / size).toFixed(2))}${unit}`;
}

interface Plot {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

interface PaybackDrawing {
  ticks: number[];
  x: (month: number) => number;
  y: (amount: number) => number;
  /** Up from zero: straight, bending, or flat until the first money arrives. */
  profit: string;
  /** Steps: each month is paid for before it starts. */
  cost: string;
  /** Where profit catches up, or null when it does not within the chart. */
  crossing: { x: number; y: number } | null;
}

export function drawPayback(
  months: RoiMonth[],
  paybackMonths: number | null,
  { left, right, top, bottom }: Plot,
): PaybackDrawing {
  const last = months[months.length - 1];
  const ticks = moneyTicks(Math.max(last.grossProfit, last.cost));
  const x = (month: number) => left + ((right - left) * month) / months.length;
  const y = (amount: number) => bottom - ((bottom - top) * amount) / ticks[ticks.length - 1];
  const point = (month: number, amount: number) => `${x(month).toFixed(1)},${y(amount).toFixed(1)}`;

  const isInside = paybackMonths !== null && paybackMonths <= months.length;
  const paid = isInside ? months[Math.max(0, Math.ceil(paybackMonths) - 1)].cost : 0;
  return {
    ticks,
    x,
    y,
    profit: `M${[point(0, 0), ...months.map((m) => point(m.month, m.grossProfit))].join("L")}`,
    cost: `M${months.flatMap((m) => [point(m.month - 1, m.cost), point(m.month, m.cost)]).join("L")}`,
    crossing: isInside ? { x: x(paybackMonths), y: y(paid) } : null,
  };
}
