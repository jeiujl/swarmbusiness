import { count, moneyWhole } from "@/lib/format";
import type { FieldId, RoiInputs } from "@/lib/roi";

/** The questions the calculator asks: their words, units and limits. */

export interface RoiField {
  id: FieldId;
  /** In the address bar. Links people have sent live on, so never rename one. */
  param: string;
  label: string;
  before?: string;
  after?: string;
  /** Limits of the number field. */
  min: number;
  max: number;
  /** The usual range, for the slider. */
  slider: [number, number];
  step: number;
  decimals: number;
}

export type FieldGroup = "volume" | "time" | "orders" | "margin";

export const FIELD_GROUPS: { id: FieldGroup; label: string; fields: FieldId[] }[] = [
  { id: "volume", label: "Your volume", fields: ["requestsPerDay", "linesPerRequest", "workingDays"] },
  { id: "time", label: "Your time", fields: ["minutesPerLine", "minutesPerRequest", "hourlyCost"] },
  { id: "orders", label: "Your orders", fields: ["averageOrder", "grossMargin", "winRate", "lostToFaster"] },
  { id: "margin", label: "Your prices", fields: ["linesUnderFloor", "pointsLost"] },
];

const percentField = { after: "%", min: 0, max: 100, step: 0.5, decimals: 1 };

export const FIELDS: Record<FieldId, RoiField> = {
  requestsPerDay: {
    id: "requestsPerDay",
    param: "requests",
    label: "Requests a day",
    min: 0,
    max: 2000,
    slider: [1, 200],
    step: 1,
    decimals: 0,
  },
  linesPerRequest: {
    id: "linesPerRequest",
    param: "lines",
    label: "Lines per request",
    min: 0,
    max: 200,
    slider: [1, 30],
    step: 0.1,
    decimals: 1,
  },
  minutesPerLine: {
    id: "minutesPerLine",
    param: "by-hand",
    label: "Minutes a line by hand",
    after: "min",
    min: 0,
    max: 60,
    slider: [0.5, 10],
    step: 0.1,
    decimals: 1,
  },
  minutesPerRequest: {
    id: "minutesPerRequest",
    param: "now",
    label: "Minutes a request with OrderDesk",
    after: "min",
    min: 0,
    max: 120,
    slider: [0.5, 15],
    step: 0.1,
    decimals: 1,
  },
  hourlyCost: {
    id: "hourlyCost",
    param: "hour",
    label: "Cost of an hour",
    before: "$",
    min: 0,
    max: 500,
    slider: [20, 100],
    step: 1,
    decimals: 0,
  },
  averageOrder: {
    id: "averageOrder",
    param: "order",
    label: "Average order",
    before: "$",
    min: 0,
    max: 1_000_000,
    slider: [100, 5000],
    step: 10,
    decimals: 0,
  },
  grossMargin: { id: "grossMargin", param: "margin", label: "Gross margin", slider: [10, 50], ...percentField },
  winRate: { id: "winRate", param: "win", label: "Requests you win", slider: [10, 80], ...percentField, step: 1, decimals: 0 },
  lostToFaster: {
    id: "lostToFaster",
    param: "lost",
    label: "Requests lost to a faster answer",
    slider: [0, 25],
    ...percentField,
  },
  linesUnderFloor: {
    id: "linesUnderFloor",
    param: "under",
    label: "Lines sold under your floor",
    slider: [0, 30],
    ...percentField,
  },
  pointsLost: {
    id: "pointsLost",
    param: "points",
    label: "Points lost on those lines",
    after: "pts",
    min: 0,
    max: 60,
    slider: [0, 20],
    step: 0.5,
    decimals: 1,
  },
  workingDays: {
    id: "workingDays",
    param: "days",
    label: "Working days a year",
    min: 0,
    max: 366,
    slider: [200, 365],
    step: 1,
    decimals: 0,
  },
};

export const FIELD_IDS = Object.keys(FIELDS) as FieldId[];

/** A label or a note in the middle of a sentence. Names in it keep their capitals. */
export const inside = (words: string): string => words.charAt(0).toLowerCase() + words.slice(1);

/** "7.5", "$37", "28%", "2 min": as it reads inside a sentence. */
export function fieldValue(id: FieldId, value: number): string {
  const { before, after, decimals } = FIELDS[id];
  if (before) return moneyWhole(value);
  // Trailing zeros go: "2 min", not "2.0 min".
  const bare = decimals === 0 ? count(value) : String(Number(value.toFixed(decimals)));
  if (after === "%") return `${bare}%`;
  return after ? `${bare} ${after}` : bare;
}

/** "40 requests a day", and "1 request a day". */
export const requestsADay = (value: number): string => `${fieldValue("requestsPerDay", value)} ${value === 1 ? "request" : "requests"} a day`;

/** What the minutes a line come to on a whole request, which is easier to check against a clock. */
export function perRequest({ minutesPerLine, linesPerRequest }: Record<FieldId, number>): string {
  const minutes = minutesPerLine * linesPerRequest;
  const said = Number(minutes.toFixed(minutes < 10 ? 1 : 0));
  const lines = fieldValue("linesPerRequest", linesPerRequest);
  return `That is ${said} ${said === 1 ? "minute" : "minutes"} for a request of ${lines} ${lines === "1" ? "line" : "lines"}.`;
}

/** Rounded to what the field can show, so the working on the page can be checked by hand. */
export function fitted(id: FieldId, value: number): number {
  const { min, max, decimals } = FIELDS[id];
  return Number(Math.min(max, Math.max(min, value)).toFixed(decimals));
}

/* ------------------------------------------------------------------ */
/* Links                                                               */
/* ------------------------------------------------------------------ */

const PRICE_PARAM = "price";
const CAUTIOUS_PARAM = "cautious";
export const COMPANY_PARAM = "for";
export const MAX_PRICE = 1_000_000;

/** Every input is written out, because the defaults on another desk would be different. */
export function toParams(inputs: RoiInputs, company = ""): URLSearchParams {
  const params = new URLSearchParams();
  for (const id of FIELD_IDS) params.set(FIELDS[id].param, String(fitted(id, inputs[id])));
  if (inputs.monthlyPrice) params.set(PRICE_PARAM, String(inputs.monthlyPrice));
  if (inputs.cautious) params.set(CAUTIOUS_PARAM, "yes");
  if (company.trim()) params.set(COMPANY_PARAM, company.trim());
  return params;
}

const OUR_PARAMS = [...FIELD_IDS.map((id) => FIELDS[id].param), PRICE_PARAM, CAUTIOUS_PARAM, COMPANY_PARAM];

/** An address with these numbers in it, or with none. Whatever else it says is left as it is. */
export function withNumbers(search: string, ours: { inputs: RoiInputs; company: string } | null): string {
  const params = new URLSearchParams(search);
  for (const name of OUR_PARAMS) params.delete(name);
  if (ours) toParams(ours.inputs, ours.company).forEach((value, name) => params.append(name, value));
  return params.size > 0 ? `?${params}` : "";
}

export interface FromLink {
  inputs: Partial<RoiInputs>;
  company: string;
}

const numberIn = (params: URLSearchParams, name: string): number | null => {
  const text = params.get(name);
  return text && /^\d+(\.\d+)?$/.test(text) ? Number(text) : null;
};

/** What a link says, or null when it has none of our numbers in it. Anything odd is ignored. */
export function fromParams(params: URLSearchParams): FromLink | null {
  const inputs: Partial<RoiInputs> = {};
  for (const id of FIELD_IDS) {
    const value = numberIn(params, FIELDS[id].param);
    if (value != null) inputs[id] = fitted(id, value);
  }
  const price = numberIn(params, PRICE_PARAM);
  if (price) inputs.monthlyPrice = Math.min(price, MAX_PRICE);
  if (Object.keys(inputs).length === 0) return null;
  // The setting travels with the numbers: a link without it means the full amounts.
  inputs.cautious = params.get(CAUTIOUS_PARAM) === "yes";
  return { inputs, company: (params.get(COMPANY_PARAM) ?? "").slice(0, 80) };
}
