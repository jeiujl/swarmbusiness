import type { CSSProperties } from "react";
import { money, quantity, unitMoney } from "@/lib/format";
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
/** Digits after the point of a price for one: 2 in $18.40, 3 in $1.565. */
export const priceDigits = (price: number): number => unitMoney(price).split(".")[1].length;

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
  const digits = Math.max(2, ...lines.map(({ unitPrice }) => priceDigits(unitPrice)));
  return {
    "--qty": widest(({ qty, sku }) => widthOf(`${quantity(qty)} ${sku?.uom ?? ""}`)),
    "--stock": widest(stockWidth),
    // Every price keeps room for the longest fraction on the order, so the points stay under each other.
    ...(digits > 2 && { "--price-digits": digits }),
    "--price": widest(({ unitPrice }) => widthOf(money(unitPrice)) + (digits - 2) * widthOf("0")),
    "--amount": widest(({ extended }) => widthOf(money(extended))),
  } as CSSProperties;
}
