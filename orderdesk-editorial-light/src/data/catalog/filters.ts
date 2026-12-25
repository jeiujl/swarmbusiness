import type { Sku } from "@/lib/types";
import { item, shelf, type OnHand, type Own } from "./build";

/** Pleated filters are bought by size and MERV, so the numbers are ours. Sold by the case, asked for by the filter. */
const PLEATED = { category: "filters", code: "FLA", brand: "Flanders", kind: "pleated filter", leadDays: 3, listAt: 2.12 } as const;
const HONEYWELL = { category: "filters", code: "HON", brand: "Honeywell", leadDays: 4, listAt: 2.05 } as const;
const APRILAIRE = { category: "filters", code: "APR", brand: "Aprilaire", leadDays: 5, listAt: 2.05 } as const;

const caseOf = (qty: number) => ({ uom: "CS", pack: { qty, unit: "EA", label: `case of ${qty}` } }) as const;

type Row = readonly [face: string, cost: number, stock: OnHand, own?: Own];

const pleated = (merv: 8 | 13, depth: 1 | 2 | 4, rows: Row[]): Sku[] =>
  rows.map(([face, cost, stock, own]) => {
    const [width, height] = face.split("x");
    return item(
      { ...PLEATED, ...caseOf(depth === 4 ? 6 : 12) },
      `PL${merv}-${width}${height}${depth}`,
      `FILTER PLEATED ${face}x${depth} MERV ${merv} CS/${depth === 4 ? 6 : 12}`.toUpperCase(),
      { dims: `${face}x${depth}`, merv },
      cost,
      stock,
      { aliases: [`${face}x${depth} pleated`, `${face}x${depth} merv ${merv}`, `${face}x${depth} pleats`], ...own },
    );
  });

/** The same size a grade finer. Counter people ask about the blower before they make this swap. */
const finer = (face: string, depth: 1 | 2): Own => ({
  subs: [[
    `FLA-PL13-${face.replace("x", "")}${depth}`,
    "upgrade",
    "Same size and case count, MERV 13 instead of 8. It resists airflow more, so check that the blower can take it.",
  ]],
});

export const FILTERS: Sku[] = [
  ...pleated(8, 1, [
    ["14x20", 36.4, [21, 14, 9]],
    ["14x25", 38.2, [17, 11, 8]],
    ["16x20", 37.1, [42, 31, 18], finer("16x20", 1)],
    ["16x25", 38.9, [63, 44, 27], finer("16x25", 1)],
    ["18x24", 41.6, [0, 0, 0]],
    ["20x20", 39.4, [38, 29, 16], finer("20x20", 1)],
    ["20x25", 41.2, [71, 52, 34], finer("20x25", 1)],
    ["24x24", 44.9, [26, 22, 13]],
    ["12x24", 37.8, [19, 16, 7]],
    ["20x24", 43.1, [0, 0, 0]],
  ]),
  ...pleated(8, 2, [
    ["16x20", 47.8, [24, 19, 11]],
    ["16x25", 50.6, [33, 27, 14]],
    ["20x20", 50.9, [31, 36, 17], finer("20x20", 2)],
    ["20x25", 54.4, [46, 41, 22], finer("20x25", 2)],
    ["24x24", 59.7, [57, 63, 29], finer("24x24", 2)],
    ["12x24", 48.3, [28, 34, 12]],
  ]),
  ...pleated(8, 4, [
    ["24x24", 52.6, [13, 17, 6]],
    ["12x24", 41.8, [9, 12, 4]],
    ["20x25", 49.9, [7, 5, 0]],
  ]),
  ...pleated(13, 1, [
    ["16x20", 62.4, [14, 12, 5]],
    ["16x25", 65.9, [23, 18, 9]],
    ["20x20", 66.8, [16, 13, 6]],
    ["20x25", 70.7, [27, 21, 11]],
  ]),
  ...pleated(13, 2, [
    ["20x20", 86.5, [9, 14, 3]],
    ["20x25", 92.8, [12, 11, 4]],
    ["24x24", 101, [15, 26, 7]],
  ]),
  ...shelf(HONEYWELL, [
    ["FC100A1029", "media filter", "FILTER MEDIA AIR CLEANER 16X25X4 MERV 11", { dims: "16x25x4", merv: 11 }, 24.6, [34, 21, 17],
      ["16x25x4 honeywell media", "f100 filter 16x25"]],
    ["FC100A1037", "media filter", "FILTER MEDIA AIR CLEANER 20X25X4 MERV 11", { dims: "20x25x4", merv: 11 }, 26.8, [29, 24, 12],
      ["20x25x4 honeywell media", "f100 filter 20x25"]],
  ]),
  ...shelf(APRILAIRE, [
    ["213", "media filter", "FILTER MEDIA AIR CLEANER 20X25X4 MERV 13 FITS 2210", { dims: "20x25x4", merv: 13 }, 29.4, [0, 0, 0],
      ["aprilaire 213", "april air 213"]],
    ["413", "media filter", "FILTER MEDIA AIR CLEANER 16X25X4 MERV 13 FITS 2410", { dims: "16x25x4", merv: 13 }, 27.9, [16, 9, 7],
      ["aprilaire 413", "april air 413"]],
    ["35", "water panel", "WATER PANEL HUMIDIFIER 35 FITS 350/360/560/568/600/700/760/768", {}, 7.85, [68, 57, 39],
      ["aprilaire 35 pad", "humidifier pad 35", "april air 35"]],
    ["10", "water panel", "WATER PANEL HUMIDIFIER 10 FITS 110/220/500/550/558", {}, 7.2, [31, 28, 16],
      ["aprilaire 10 pad", "humidifier pad 10", "april air 10"]],
  ]),
];
