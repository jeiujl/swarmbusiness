import { list } from "../../format";
import { plainKey } from "../text";
import type { ColumnDef, ColumnType } from "./types";

/** One column in words, the same on the Data page and in docs/DATA.md. */
export interface ColumnNote {
  name: string;
  required: boolean;
  numeric: boolean;
  /** The unit, or the kind of value where there is none. */
  unit: string;
  example: string;
  description: string;
  /** Every value a choice accepts, in a sentence. */
  accepts: string;
  /** What happens when the column or the cell is missing. */
  missing: string;
  /** Other headers that are recognized, without those that differ only in case or spaces. */
  aliases: string[];
}

const KIND: Record<ColumnType, string> = {
  text: "text",
  integer: "whole number",
  number: "number",
  money: "$",
  share: "share",
  latitude: "degrees",
  longitude: "degrees",
  choice: "one value",
  choices: "one or more values",
  list: "list",
};

const WORDS: ReadonlySet<ColumnType> = new Set(["text", "choice", "choices", "list"]);

export const isNumeric = ({ type }: ColumnDef): boolean => !WORDS.has(type);

export function describeColumn(column: ColumnDef): ColumnNote {
  const { key, type, required = false, unit, example, description, options } = column;
  const seen = new Set([plainKey(key)]);
  return {
    name: key,
    required,
    numeric: isNumeric(column),
    unit: unit ?? KIND[type],
    example,
    description,
    accepts: options ? `Accepts ${list(Object.keys(options))}.` : "",
    missing: whenMissing(column),
    aliases: column.aliases.filter((alias) => {
      const known = seen.has(plainKey(alias));
      seen.add(plainKey(alias));
      return !known;
    }),
  };
}

function whenMissing({ required, fallback }: ColumnDef): string {
  if (!required) return fallback?.text ?? "Stays empty";
  return fallback ? `${fallback.text}. Otherwise the row is left out` : "The row is left out";
}
