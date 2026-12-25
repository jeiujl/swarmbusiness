import { describe, expect, it } from "vitest";
import { TABLE_IDS } from "../../types";
import { readCell, wordsOf } from "../import/cells";
import { plainKey } from "../text";
import { SCHEMAS } from "./index";

const PLAIN = { decimalComma: false, percentPoints: false };

describe.each(TABLE_IDS)("the %s schema", (table) => {
  const { columns } = SCHEMAS[table];

  it("gives every header one meaning", () => {
    const owners = new Map<string, string>();
    const clashes: string[] = [];
    for (const { key, aliases } of columns) {
      for (const name of new Set([key, ...aliases].map(plainKey))) {
        if (owners.has(name)) clashes.push(`${name}: ${owners.get(name)} and ${key}`);
        owners.set(name, key);
      }
    }
    expect(clashes).toEqual([]);
  });

  it("gives every word of a choice one meaning", () => {
    for (const column of columns.filter(({ options }) => options)) {
      for (const [value, words] of Object.entries(column.options ?? {})) {
        const wrong = [value, ...words].filter((word) => wordsOf(column).get(plainKey(word)) !== value);
        expect(wrong, `${column.key}: ${value}`).toEqual([]);
      }
    }
  });

  it("has an example that passes its own checks, and a description, in every column", () => {
    for (const column of columns) {
      const { value, issues } = readCell(column, column.example, PLAIN);
      expect(issues, column.key).toEqual([]);
      expect(value, column.key).toBeDefined();
      expect(column.description, column.key).toMatch(/^[A-Z0-9“].*\.$/i);
    }
  });

  it("keeps the usual range inside the allowed one", () => {
    for (const { key, usual, min = -Infinity, max = Infinity } of columns) {
      if (usual) expect(usual[0] >= min && usual[1] <= max && usual[0] < usual[1], key).toBe(true);
    }
  });
});
