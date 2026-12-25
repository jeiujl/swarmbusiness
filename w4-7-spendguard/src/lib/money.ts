import type { Cents, Company, Currency } from "@/lib/types";

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(currency: Currency, digits: 0 | 2): Intl.NumberFormat {
  const key = `${currency}:${digits}`;
  let format = formatters.get(key);
  if (!format) {
    format = new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
    formatters.set(key, format);
  }
  return format;
}

/** "$4,800.00", "€1,250.00", "CA$90.00" */
export function formatMoney(cents: Cents, currency: Currency = "USD"): string {
  return formatter(currency, 2).format(cents / 100);
}

/** "$4,800" — for limits and budgets, which are set in whole dollars. Falls back to cents when there are any. */
export function formatDollars(cents: Cents): string {
  return formatter("USD", cents % 100 === 0 ? 0 : 2).format(cents / 100);
}

/** "$4.8K", "$1.24M" — for axes and tight spaces only. Tables always show the full figure. */
export function formatCompact(cents: Cents): string {
  const dollars = cents / 100;
  const abs = Math.abs(dollars);
  const sign = dollars < 0 ? "-" : "";
  if (abs >= 1_000_000) return `${sign}$${trim(abs / 1_000_000, 2)}M`;
  if (abs >= 1_000) return `${sign}$${trim(abs / 1_000, 1)}K`;
  return `${sign}$${Math.round(abs)}`;
}

function trim(value: number, digits: number): string {
  return value.toFixed(digits).replace(/\.?0+$/, "");
}

/** "+$1,200.00", "-$300.00", "$0.00" */
export function formatChange(cents: Cents): string {
  if (cents === 0) return formatMoney(0);
  return `${cents > 0 ? "+" : "-"}${formatMoney(Math.abs(cents))}`;
}

/** "62%", "12.5%" */
export function formatPercent(value: number, digits = 0): string {
  return `${trimPercent(value.toFixed(digits))}%`;
}

function trimPercent(text: string): string {
  return text.includes(".") ? text.replace(/\.?0+$/, "") : text;
}

export function toUsdCents(amountCents: Cents, currency: Currency, company: Pick<Company, "fxToUsd">): Cents {
  return currency === "USD" ? amountCents : Math.round(amountCents * company.fxToUsd[currency]);
}
