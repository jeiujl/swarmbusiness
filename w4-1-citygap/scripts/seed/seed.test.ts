import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { USES } from "../../src/lib/catalog";
import { USE_IDS, type UseId } from "../../src/lib/types";
import { buildDemoTables } from "./build";
import { FABRIC, MALL_STREETS } from "./fabric";
import { addresses, shapes } from "./inputs";
import { toRecordLines } from "./record-lines";
import { SHOPPING_STREETS } from "./streets";
import { ZONING_RULES } from "./zoning";

const areaIds = shapes.map(({ id }) => id).sort();
const streetsIn = (areaId: string) => new Set(addresses[areaId].map(({ street }) => street));

/** How each type appears in a zoning note. */
const IN_A_NOTE: Record<UseId, RegExp> = {
  coffee: /café/i,
  gym: /\bgyms\b/i,
  grocery: /\bgrocery stores\b/i,
  clinic: /\bclinics\b/i,
  laundromat: /\blaundromats\b/i,
  pharmacy: /\b(pharmacy|pharmacies)\b/i,
  childcare: /\bchildcare\b/i,
};

describe("the generator", () => {
  it("writes the same tables every time, and they are the ones checked in", () => {
    for (const [table, rows] of Object.entries(buildDemoTables())) {
      const checkedIn = readFileSync(new URL(`../../src/data/demo/${table}.json`, import.meta.url), "utf8");
      expect(toRecordLines(rows) === checkedIn, `${table}.json is out of date, run "npm run seed"`).toBe(true);
    }
  });
});

describe("hand-written inputs", () => {
  it("place every neighborhood in exactly one fabric", () => {
    expect(Object.values(FABRIC).flat().sort()).toEqual(areaIds);
  });

  it("name shopping streets that exist, for every neighborhood", () => {
    expect(Object.keys(SHOPPING_STREETS).sort()).toEqual(areaIds);
    for (const [areaId, streets] of Object.entries(SHOPPING_STREETS)) {
      const known = streetsIn(areaId);
      expect(streets.filter((street) => !known.has(street)), areaId).toEqual([]);
    }
  });

  it("put malls on streets that exist", () => {
    for (const [areaId, streets] of Object.entries(MALL_STREETS)) {
      const known = streetsIn(areaId);
      expect(streets.some((street) => known.has(street)), areaId).toBe(true);
    }
  });
});

describe("zoning notes", () => {
  it.each(Object.entries(ZONING_RULES))("%s names every type it limits", (_, rule) => {
    const limits = rule as { note: string; prohibited?: readonly UseId[]; conditional?: readonly UseId[] };
    for (const use of [...(limits.prohibited ?? []), ...(limits.conditional ?? [])]) {
      expect(limits.note, USES[use].label).toMatch(IN_A_NOTE[use]);
    }
  });

  it("never both rule out and permit the same type", () => {
    for (const [id, rule] of Object.entries(ZONING_RULES)) {
      const limits = rule as { prohibited?: readonly UseId[]; conditional?: readonly UseId[] };
      const both = USE_IDS.filter((use) => limits.prohibited?.includes(use) && limits.conditional?.includes(use));
      expect(both, id).toEqual([]);
    }
  });
});
