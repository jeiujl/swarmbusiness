import type { RoiInputs } from "@/lib/types";
import { clamp } from "@/lib/utils";

export type RoiField = keyof RoiInputs;
type FieldKind = "count" | "percent" | "money";

/** `most` is the largest number worth taking seriously. Past it a typo is likelier than a business. */
export const FIELDS: Record<RoiField, { kind: FieldKind; most: number }> = {
  monthlyLeads: { kind: "count", most: 100_000 },
  missedPct: { kind: "percent", most: 100 },
  recoveryPct: { kind: "percent", most: 100 },
  closePct: { kind: "percent", most: 100 },
  avgTicket: { kind: "money", most: 10_000_000 },
  marginPct: { kind: "percent", most: 100 },
  planMonthly: { kind: "money", most: 100_000 },
};

const NICE = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10];

/** The next number up that looks chosen rather than calculated: 960 becomes 1,000. */
export function niceCeil(value: number): number {
  if (value <= 0) return 1;
  const power = 10 ** Math.floor(Math.log10(value));
  const step = NICE.find((nice) => nice * power >= value * (1 - 1e-9)) ?? 10;
  return Number((step * power).toPrecision(12));
}

interface SliderRange {
  min: number;
  max: number;
  step: number;
}

/**
 * A slider that suits this trade: 24 inquiries a month and 320 do not share a scale.
 * It stretches when someone types past the end, so slider and number always agree.
 */
export function sliderRange(field: RoiField, usual: number, value: number): SliderRange {
  const { kind, most } = FIELDS[field];
  const reach = kind === "percent" ? Math.max(20, usual * 2.5) : usual * 3;
  const max = Math.min(most, Math.max(niceCeil(reach), value > 0 ? niceCeil(value) : 1));
  if (kind === "percent") return { min: 0, max, step: max <= 20 ? 0.5 : 1 };
  const step = 10 ** Math.max(0, Math.floor(Math.log10(max)) - 2);
  return { min: 0, max, step: max / step > 400 ? step * 5 : step };
}

/** "3,100", "$3.1k" and "27 %" are all fine. Null when there is no number in it. */
export function parseAmount(field: RoiField, text: string): number | null {
  const match = /^[$\s]*(\d[\d,]*\.?\d*|\.\d+)\s*([km%]?)\s*$/i.exec(text);
  if (!match) return null;
  const scale = { k: 1000, m: 1_000_000 }[match[2].toLowerCase()] ?? 1;
  const { kind, most } = FIELDS[field];
  const places = kind === "percent" ? 10 : 1;
  const value = Number(match[1].replaceAll(",", "")) * scale;
  return clamp(Math.round(value * places) / places, 0, most);
}

export type PresetId = "cautious" | "typical" | "strong";
type Rates = Pick<RoiInputs, "missedPct" | "recoveryPct" | "closePct">;

export const PRESETS: readonly { value: PresetId; label: string }[] = [
  { value: "cautious", label: "Cautious" },
  { value: "typical", label: "Typical" },
  { value: "strong", label: "Strong" },
];

const LEAN: Record<PresetId, Rates> = {
  cautious: { missedPct: 0.7, recoveryPct: 0.6, closePct: 0.8 },
  typical: { missedPct: 1, recoveryPct: 1, closePct: 1 },
  strong: { missedPct: 1.2, recoveryPct: 1.3, closePct: 1.1 },
};

/** Only the rates move. Leads, prices and margin are facts the owner already gave us. */
export function presetRates(id: PresetId, usual: Rates): Rates {
  const lean = (field: keyof Rates) => {
    const value = Math.min(100, usual[field] * LEAN[id][field]);
    const places = value < 10 ? 2 : 1;
    return id === "typical" ? usual[field] : Math.round(value * places) / places;
  };
  return {
    missedPct: lean("missedPct"),
    recoveryPct: lean("recoveryPct"),
    closePct: lean("closePct"),
  };
}

/** The preset these numbers match, or "" once the owner has made them their own. */
export function matchingPreset(inputs: Rates, usual: Rates): PresetId | "" {
  const match = PRESETS.find(({ value }) => {
    const rates = presetRates(value, usual);
    return (Object.keys(rates) as (keyof Rates)[]).every((key) => rates[key] === inputs[key]);
  });
  return match?.value ?? "";
}
