import type { Cents } from "@/lib/types";

/**
 * Reads an amount the way people type one: "$4,800", "4800.5", "4.8k", "1.2m". Returns whole cents, or null when it
 * is not an amount.
 */
export function parseMoney(text: string): Cents | null {
  const amount = text.trim().replace(/\s*USD$/i, "").replace(/^\$\s+/, "$");
  const match = /^(-?)\$?(\d+(?:,\d{3})*|\d*)(\.\d+)?\s*([km])?$/i.exec(amount);
  if (!match) return null;
  const [, sign, whole, fraction = "", scale] = match;
  if (whole === "" && fraction === "") return null;
  const dollars = Number(`${whole.replaceAll(",", "") || "0"}${fraction}`);
  const factor = scale ? { k: 1_000, m: 1_000_000 }[scale.toLowerCase() as "k" | "m"] : 1;
  const cents = Math.round(dollars * factor * 100);
  return sign ? 0 - cents : cents;
}

/** Reads a whole number, with or without its unit: "14", "14 days", "25%". Null when it is not a number. */
export function parseWhole(text: string): number | null {
  const match = /^(-?\d+(?:,\d{3})*)(?:\.0*)?\s*(?:%|[a-z]+)?$/i.exec(text.trim());
  return match ? Number(match[1].replaceAll(",", "")) : null;
}

export interface Range {
  min: number;
  max: number;
}

export function clamp(value: number, { min, max }: Range): number {
  return Math.min(max, Math.max(min, value));
}

/** The next multiple of `step` up or down, so $4,950 steps to $5,000 rather than to $5,050. */
export function stepFrom(value: number, step: number, direction: 1 | -1): number {
  const steps = value / step;
  return (direction === 1 ? Math.floor(steps) + 1 : Math.ceil(steps) - 1) * step;
}
