import type { CSSProperties } from "react";
import { count, money } from "@/lib/format";
import { stockLabel } from "@/lib/labels";
import { needsStandIn } from "@/lib/stock";
import type { WorkingLine } from "@/lib/types";

/** What one character takes, in rem. All figures are equally wide, and so is the dollar sign. */
const WIDTHS: [RegExp, number][] = [
  [/[\d$]/, 0.615],
  [/[A-Z]/, 0.5],
  [/[a-z]/, 0.41],
  [/./, 0.27],
];
/** The warning sign in front of a stock figure, with its gap. */
const FLAG = 1;

const widthOf = (text: string) =>
  [...text].reduce((sum, sign) => sum + WIDTHS.find(([kind]) => kind.test(sign))![1], 0);

const stockWidth = ({ stock }: WorkingLine): number =>
  stock ? widthOf(stockLabel(stock)) + (needsStandIn(stock) ? FLAG : 0) : 0;

/**
 * Room for the widest figures of an order, the same on every line, so that thousands of feet
 * do not run into the stock count. It only ever adds to the usual widths, which are in globals.css.
 */
export function figureColumns(lines: WorkingLine[]): CSSProperties {
  const widest = (width: (line: WorkingLine) => number) => `${Math.max(0, ...lines.map(width)).toFixed(2)}rem`;
  return {
    "--qty": widest(({ qty, sku }) => widthOf(`${count(qty)} ${sku?.uom ?? ""}`)),
    "--stock": widest(stockWidth),
    "--price": widest(({ unitPrice }) => widthOf(money(unitPrice))),
    "--amount": widest(({ extended }) => widthOf(money(extended))),
  } as CSSProperties;
}
