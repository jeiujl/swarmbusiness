import * as format from "../../format";
import type { CellValue, ColumnDef } from "../schema";
import { cleanText, plainKey } from "../text";
import { readNumber } from "./numbers";
import type { Issue } from "./problems";

/** What the whole column says about how to read one of its cells. */
export interface ColumnContext {
  decimalComma: boolean;
  /** A share column that holds 36 rather than 0.36 or 36%. */
  percentPoints: boolean;
}

export interface CellReading {
  /** Undefined when the cell is empty or cannot be used. */
  value?: CellValue;
  issues: Issue[];
}

const NOTHING: CellReading = { issues: [] };
const MISSING = new Set(["", "na", "null", "undefined", "none", "nil", "unknown", "tbd", "tba", "notavailable"]);
const MISSING_TEXT = /^(#?n\/a|none|null|undefined)$/i;
const SPREADSHEET_ERROR = /^#(ref|value|div\/0|name|num|null)[!?]?$/i;

const error = (message: string, fix?: string): CellReading => ({
  issues: [{ severity: "error", message, fix }],
});

export function readCell(column: ColumnDef, raw: unknown, context: ColumnContext): CellReading {
  if (raw === null || raw === undefined) return NOTHING;
  if (column.type === "choices" || column.type === "list") return readMany(column, raw);
  if (typeof raw === "object") {
    return error("This holds a nested value.", "Write a single value.");
  }
  const text = String(raw).trim();
  if (SPREADSHEET_ERROR.test(text)) {
    return error("This is a spreadsheet error.", "Correct the formula and save the file again.");
  }
  switch (column.type) {
    case "text":
      return readText(column, text);
    case "choice":
      return readChoice(column, text);
    default:
      return readFigure(column, raw, text, context);
  }
}

function readText(column: ColumnDef, raw: string): CellReading {
  const maxLength = column.maxLength ?? 120;
  const { text, stripped, cut } = cleanText(raw, maxLength);
  if (MISSING_TEXT.test(text) || !/[^\s\p{P}\p{S}]/u.test(text)) return NOTHING;
  const issues: Issue[] = [];
  if (cut) {
    issues.push({
      severity: "warning",
      message: `This was longer than ${maxLength} characters, so the end was cut off.`,
    });
  }
  if (stripped) {
    issues.push({ severity: "warning", message: "Hidden characters were removed from this." });
  }
  if (/<\/?[a-z][^>]*>/i.test(text)) {
    issues.push({ severity: "warning", message: "This contains HTML. It is shown as plain text." });
  }
  return { value: text, issues };
}

const lookups = new WeakMap<ColumnDef, Map<string, string>>();

/** Every accepted word of a column, from its plain key to the value it stands for. */
export function wordsOf(column: ColumnDef): Map<string, string> {
  let words = lookups.get(column);
  if (!words) {
    words = new Map();
    for (const [value, others] of Object.entries(column.options ?? {})) {
      for (const word of [value, ...others]) words.set(plainKey(word), value);
    }
    lookups.set(column, words);
  }
  return words;
}

function readChoice(column: ColumnDef, text: string): CellReading {
  const value = wordsOf(column).get(plainKey(text));
  if (value !== undefined) return { value, issues: [] };
  if (MISSING.has(plainKey(text))) return NOTHING;
  return error(
    "This is not one of the accepted values.",
    column.hint ?? `Use ${format.list(Object.keys(column.options ?? {})).replace(/ and ([^ ]+)$/, " or $1")}.`,
  );
}

function readMany(column: ColumnDef, raw: unknown): CellReading {
  const isList = column.type === "list";
  const parts = Array.isArray(raw)
    ? raw.filter((item) => item !== null && typeof item !== "object").map(String)
    : typeof raw === "object"
      ? []
      : String(raw).split(isList ? /[;|\n]/ : /[;,|\n]/);
  const issues: Issue[] = [];
  const values: string[] = [];
  for (const part of parts) {
    /* A semicolon separates items in a CSV cell, so an item cannot contain one. */
    const { text, cut } = cleanText(part.replace(/[;|]/g, ","), column.maxLength ?? 80);
    if (text === "" || MISSING.has(plainKey(text))) continue;
    if (cut) issues.push({ severity: "warning", message: "An item was too long, so its end was cut off." });
    const value = isList ? text : wordsOf(column).get(plainKey(text));
    if (value === undefined) {
      issues.push({
        severity: "warning",
        message: `“${text}” is not a business type CityGap knows, so it was left out.`,
        fix: `The types are ${format.list(Object.keys(column.options ?? {}))}.`,
      });
    } else if (!values.includes(value)) {
      values.push(value);
    }
  }
  const { maxItems = Infinity } = column;
  if (values.length > maxItems) {
    issues.push({ severity: "warning", message: `Only the first ${maxItems} items were kept.` });
  }
  return { value: values.length > 0 ? values.slice(0, maxItems) : undefined, issues };
}

function readFigure(column: ColumnDef, raw: unknown, text: string, context: ColumnContext): CellReading {
  if (typeof raw === "number" && Number.isFinite(raw)) return checkFigure(column, raw, false, context);
  if (/^[\s\p{P}\p{S}]*$/u.test(text) || MISSING.has(plainKey(text))) return NOTHING;
  if (column.type === "latitude" || column.type === "longitude") return readDegrees(column, text, context);
  const reading = readNumber(text, context.decimalComma);
  switch (reading.kind) {
    case "number":
      return checkFigure(column, reading.value, reading.percent, context);
    case "range":
      return error("This is a range.", "Write one number, for example the middle of the range.");
    case "monthly":
      return error("This is a monthly figure.", `Multiply it by 12. ${column.hint ?? ""}`.trim());
    case "text":
      return error("This is not a number.", column.hint ?? `Write a number, such as ${column.example}.`);
  }
}

function readDegrees(column: ColumnDef, text: string, context: ColumnContext): CellReading {
  const match = /^([^°NSEWO]*?)\s*°?\s*([NSEWO]?)$/i.exec(text);
  const reading = match ? readNumber(match[1], context.decimalComma) : null;
  if (!match || reading?.kind !== "number" || Math.abs(reading.value) > 180) {
    return error(
      "This is not a position in degrees.",
      `Write decimal degrees, such as ${column.example}, not minutes and seconds.`,
    );
  }
  const isNegative = /[SWO]/i.test(match[2]);
  return { value: isNegative ? -Math.abs(reading.value) : reading.value, issues: [] };
}

function checkFigure(
  column: ColumnDef,
  figure: number,
  percent: boolean,
  { percentPoints }: ColumnContext,
): CellReading {
  const { type, min = -Infinity, max = Infinity, usual, hint } = column;
  const scaled = percent || (type === "share" && percentPoints) ? figure / 100 : figure;
  const value =
    type === "integer"
      ? Math.round(scaled)
      : type === "latitude" || type === "longitude"
        ? scaled
        : Number(scaled.toPrecision(12));
  if (value < min) {
    return error(
      min === 0 ? "This cannot be negative." : `This is below ${bound(column, min)}, the lowest value allowed.`,
      hint,
    );
  }
  if (value > max) return error(`This is above ${bound(column, max)}, the highest value allowed.`, hint);
  if (usual && (value < usual[0] || value > usual[1])) {
    return {
      value,
      issues: [
        {
          severity: "warning",
          message: `This is unusually ${value < usual[0] ? "low" : "high"}.`,
          fix: hint ?? `Most are between ${bound(column, usual[0])} and ${bound(column, usual[1])}.`,
        },
      ],
    };
  }
  return { value, issues: [] };
}

function bound({ type }: ColumnDef, value: number): string {
  if (type === "money") return format.moneyExact(value);
  if (type === "share") return format.percent(value);
  return Number.isInteger(value) ? format.integer(value) : String(value);
}

/**
 * True when a share column is written in percentage points. One odd value among fractions is a
 * mistake in that row, not a sign that the whole column is meant differently.
 */
export function holdsPercentPoints(values: readonly unknown[], decimalComma: boolean): boolean {
  let figures = 0;
  let aboveOne = 0;
  for (const value of values) {
    const reading: ReturnType<typeof readNumber> =
      typeof value === "number"
        ? { kind: "number", value, percent: false }
        : readNumber(String(value ?? ""), decimalComma);
    if (reading.kind !== "number" || reading.percent) continue;
    figures++;
    if (Math.abs(reading.value) > 1) aboveOne++;
  }
  return figures > 0 && aboveOne / figures >= 0.5;
}
