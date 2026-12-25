import Papa from "papaparse";
import { TABLE_IDS, type TableId } from "../../types";
import { plainKey, unguard } from "../text";
import type { Refusal } from "./decode";
import { knownHeaders } from "./recognize";

export interface RawRow {
  row: number;
  values: readonly unknown[];
  /** The row as a whole could not be read properly. */
  broken?: { message: string; fix: string };
}

/** A table as it stands in the file, before anything is known about its columns. */
export interface RawTable {
  /** Set when the file names its tables. */
  table?: TableId;
  headers: readonly string[];
  rows: readonly RawRow[];
  decimalComma: boolean;
}

export interface RawFile {
  tables: RawTable[];
  /** Said by the file itself. */
  city?: string;
  notice?: string;
}

/** Wider than any table people keep by hand, and narrow enough to stay fast. */
const MAX_HEADERS = 300;
/** Reports often start with a title and a date. The header row is looked for this far down. */
const HEADER_SEARCH_ROWS = 12;

export function parseText(text: string): RawFile | { refused: Refusal } {
  return /^\s*[[{]/.test(text) ? parseJson(text) : parseCsv(text);
}

function parseCsv(text: string): RawFile | { refused: Refusal } {
  const delimiter = findDelimiter(text);
  const { data, errors } = Papa.parse<string[]>(text, { delimiter });
  const unclosed = errors.find(({ code }) => code === "MissingQuotes");
  if (unclosed) {
    return {
      refused: {
        message: `A quotation mark that opens near row ${(unclosed.row ?? 0) + 1} is never closed, so the rest of the file runs together.`,
        fix: "Close it, or write it twice when it belongs to the text.",
      },
    };
  }

  const { index } = findHeader(data);
  const headers = data[index].slice(0, MAX_HEADERS).map((header) => header.trim());
  const badlyQuoted = new Set(errors.filter(({ type }) => type === "Quotes").map(({ row }) => row));
  const rows: RawRow[] = [];
  for (let i = index + 1; i < data.length; i++) {
    const values = data[i];
    if (isBlank(values)) continue;
    let broken: RawRow["broken"];
    if (badlyQuoted.has(i)) {
      broken = {
        message: "The quotation marks in this row do not match.",
        fix: "Write a quotation mark twice when it belongs to the text.",
      };
    } else if (!isBlank(values.slice(headers.length))) {
      broken = {
        message: `This row has more values than the ${headers.length} columns in the header.`,
        fix: "Put quotation marks around values that contain a comma.",
      };
    }
    rows.push({ row: i + 1, values: values.map(unguard), broken });
  }
  return { tables: [{ headers, rows, decimalComma: delimiter === ";" && !rows.some(writesPoints) }] };
}

/** Four digits after a point cannot be thousands, so 43.6656 shows how the file writes decimals. */
const writesPoints = ({ values }: RawRow) =>
  values.some((value) => /^\s*[+-]?\d+\.\d{4,}\s*$/.test(String(value)));

const isBlank = (values: readonly string[]) => values.every((value) => value.trim() === "");

/** The separator that brings out the most column names. Lists inside cells mislead a plain count. */
function findDelimiter(text: string): string {
  let best = { delimiter: ",", known: 0, width: 0 };
  for (const delimiter of [",", ";", "\t", "|"]) {
    const { data } = Papa.parse<string[]>(text, { delimiter, preview: HEADER_SEARCH_ROWS });
    const { index, known } = findHeader(data);
    const width = data[index]?.length ?? 0;
    if (known > best.known || (known === best.known && width > best.width)) best = { delimiter, known, width };
  }
  return best.delimiter;
}

/** The row with the most column names CityGap knows, or the first one that is not blank. */
function findHeader(data: string[][]): { index: number; known: number } {
  let best = { index: Math.max(0, data.findIndex((values) => !isBlank(values))), known: 0 };
  data.slice(0, HEADER_SEARCH_ROWS).forEach((values, index) => {
    const known = knownHeaders(values);
    /* A title such as "Address list" can hold one known word by chance. */
    if (known > Math.max(1, best.known)) best = { index, known };
  });
  return best;
}

type JsonObject = Record<string, unknown>;
const isObject = (value: unknown): value is JsonObject =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const SHAPE_ADVICE =
  "Use a list with one object per record, or an object with neighborhoods, spending, businesses and vacancies.";

function parseJson(text: string): RawFile | { refused: Refusal } {
  let content: unknown;
  try {
    content = JSON.parse(text);
  } catch (cause) {
    const position = /position (\d+)/.exec(cause instanceof Error ? cause.message : "")?.[1];
    const line = position ? text.slice(0, Number(position)).split("\n").length : null;
    return {
      refused: {
        message: line ? `The JSON has a mistake near line ${line}.` : "The JSON has a mistake in it.",
        fix: "Check for a missing comma, bracket or quotation mark, or export the file again.",
      },
    };
  }

  if (Array.isArray(content)) return fromRecords(content);
  if (!isObject(content)) return { refused: { message: "The JSON holds no records.", fix: SHAPE_ADVICE } };
  if (Array.isArray(content.features)) return fromFeatures(content.features);

  const tables: RawTable[] = [];
  for (const [key, value] of Object.entries(content)) {
    const table = TABLE_IDS.find((id) => plainKey(id) === plainKey(key));
    if (!table || !Array.isArray(value) || value.length === 0) continue;
    const records = value.filter(isObject);
    if (records.length > 0) tables.push({ table, ...toTable(value) });
  }
  if (tables.length === 0) {
    return { refused: { message: "The JSON holds none of the four tables.", fix: SHAPE_ADVICE } };
  }
  const { city, notice } = content;
  return {
    tables,
    ...(typeof city === "string" && city.trim() !== "" && { city }),
    ...(typeof notice === "string" && notice.trim() !== "" && { notice }),
  };
}

function fromRecords(records: unknown[]): RawFile | { refused: Refusal } {
  return records.some(isObject)
    ? { tables: [toTable(records)] }
    : { refused: { message: "The JSON holds no records.", fix: SHAPE_ADVICE } };
}

/** GeoJSON, as open data portals publish it. */
function fromFeatures(features: unknown[]): RawFile | { refused: Refusal } {
  const points = features.map(pointFeature);
  if (features.some(isObject) && !points.some(isObject)) {
    return {
      refused: {
        message: "This GeoJSON file holds lines or shapes, and CityGap reads only points.",
        fix: "Save it as CSV, with a latitude and a longitude in every row.",
      },
    };
  }
  return fromRecords(points);
}

function pointFeature(feature: unknown): unknown {
  if (!isObject(feature) || !isObject(feature.geometry) || feature.geometry.type !== "Point") return null;
  return { ...(isObject(feature.properties) ? feature.properties : {}), coordinates: feature.geometry.coordinates };
}

/** Records as rows. Inner objects become columns such as "zoning note". */
function toTable(records: readonly unknown[]): Omit<RawTable, "table"> {
  const columns = new Map<string, number>();
  const rows: RawRow[] = [];
  records.forEach((record, i) => {
    if (!isObject(record)) return;
    const values: unknown[] = [];
    for (const [header, value] of flatten(record)) {
      let column = columns.get(header);
      if (column === undefined) {
        if (columns.size >= MAX_HEADERS) continue;
        columns.set(header, (column = columns.size));
      }
      values[column] = value;
    }
    if (values.length > 0) rows.push({ row: i + 1, values });
  });
  return { headers: [...columns.keys()], rows, decimalComma: false };
}

const POSITION_KEYS = new Set(["centroid", "coordinates", "position", "lnglat"]);

function flatten(record: JsonObject): [header: string, value: unknown][] {
  return Object.entries(record).flatMap(([key, value]): [string, unknown][] => {
    if (POSITION_KEYS.has(plainKey(key)) && Array.isArray(value) && value.length >= 2) {
      return [
        ["lng", value[0]],
        ["lat", value[1]],
      ];
    }
    if (isObject(value)) return Object.entries(value).map(([inner, item]) => [`${key} ${inner}`, item]);
    return [[key, value]];
  });
}
