import { TORONTO_PROJECTION } from "@/lib/geo";
import type { CityModel } from "@/lib/engine";
import type { Bounds } from "./drawing";
import { shapesOf } from "./shapes";

/** The piece of paper the city is drawn on, ruled into squares that the edge references name. */
export interface Sheet {
  bounds: Bounds;
  /** Around the neighborhoods. */
  city: Bounds;
  /** Side of a grid square in map units. */
  cell: number;
  columns: number;
  rows: number;
}

/** Far enough past the sheet, in map units, that the end of a drawn line never shows. */
export const FAR = 9000;

const COLUMNS = 8;
const ROWS = 6;
/** Toronto's sheet starts here, a little outside the basemap's own frame. */
const TORONTO = { u: -860, v: -480, cell: 230 };
const MARGIN = 1.08;

/** Only Toronto has a drawn basemap. Other cities keep the grid, the names and their own shapes. */
export const isToronto = (model: CityModel) => model.projection === TORONTO_PROJECTION;

export function sheetOf(model: CityModel): Sheet {
  const city = shapesOf(model).bounds;
  let { u, v, cell } = TORONTO;
  if (!isToronto(model)) {
    const width = city[2] - city[0];
    const height = city[3] - city[1];
    cell = Math.max((width * MARGIN) / COLUMNS, (height * MARGIN) / ROWS);
    u = (city[0] + city[2] - cell * COLUMNS) / 2;
    v = (city[1] + city[3] - cell * ROWS) / 2;
  }
  return {
    bounds: [u, v, u + cell * COLUMNS, v + cell * ROWS],
    city,
    cell,
    columns: COLUMNS,
    rows: ROWS,
  };
}

export const columnName = (index: number) => String.fromCharCode(65 + index);
export const rowName = (index: number) => String(index + 1);
