import type { Quote } from "@/lib/types";

type Lines = Pick<Quote, "items">;

/** Units whose plural is not just an "s" more. */
const PLURALS: Record<string, string> = { foot: "feet", "sq ft": "sq ft", tax: "tax" };

const dollars = (digits: 0 | 2) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
const WHOLE = dollars(0);
const TO_THE_CENT = dollars(2);

const hasCents = (value: number) => Math.round(value * 100) % 100 !== 0;

/** "27 squares", "9.5 hours", "90 feet" */
export function quantityLabel(quantity: number, unit: string): string {
  const many = PLURALS[unit] ?? `${unit}s`;
  return `${quantity.toLocaleString("en-US")} ${quantity === 1 ? unit : many}`;
}

/** What one of them costs: "$600", "$0.38" */
export function eachLabel(unitPrice: number): string {
  return (hasCents(unitPrice) ? TO_THE_CENT : WHOLE).format(unitPrice);
}

export function quoteTotal({ items }: Lines): number {
  return items.reduce((sum, { quantity, unitPrice }) => sum + quantity * unitPrice, 0);
}

/** To the cent when any line has cents, so the column adds up on a calculator. */
export function priceFormat({ items }: Lines): (value: number) => string {
  const toTheCent = items.some(({ quantity, unitPrice }) => hasCents(quantity * unitPrice));
  const format = toTheCent ? TO_THE_CENT : WHOLE;
  return (value) => format.format(value);
}
