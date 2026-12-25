import type { CategoryId, MarginRules, QuantityBreak, Tier } from "@/lib/types";

/**
 * Target and floor gross margin by category and customer tier.
 *
 * Commodity lines (wire, conduit, copper, refrigerant) run thin because every
 * contractor knows the street price. Repair parts and bearings carry more
 * because availability matters more than price when a unit is down.
 */
type Row = [target: [number, number, number, number], floor: [number, number, number, number]];

// Columns: key, contract, standard, counter.
const TABLE: Record<CategoryId, Row> = {
  breakers: [[0.22, 0.26, 0.31, 0.38], [0.16, 0.19, 0.23, 0.28]],
  wire: [[0.13, 0.16, 0.2, 0.26], [0.09, 0.11, 0.14, 0.18]],
  conduit: [[0.17, 0.2, 0.25, 0.32], [0.12, 0.14, 0.18, 0.23]],
  boxes: [[0.28, 0.32, 0.37, 0.44], [0.2, 0.23, 0.27, 0.33]],
  devices: [[0.27, 0.31, 0.36, 0.43], [0.19, 0.22, 0.26, 0.32]],
  fuses: [[0.29, 0.33, 0.38, 0.45], [0.21, 0.24, 0.28, 0.34]],
  "motor-control": [[0.25, 0.29, 0.34, 0.41], [0.18, 0.21, 0.25, 0.31]],
  lighting: [[0.22, 0.26, 0.31, 0.38], [0.16, 0.18, 0.22, 0.28]],
  disconnects: [[0.24, 0.28, 0.33, 0.4], [0.17, 0.2, 0.24, 0.3]],
  capacitors: [[0.36, 0.41, 0.47, 0.54], [0.27, 0.31, 0.36, 0.42]],
  "hvac-motors": [[0.28, 0.32, 0.38, 0.45], [0.2, 0.23, 0.28, 0.34]],
  thermostats: [[0.24, 0.28, 0.33, 0.4], [0.17, 0.2, 0.24, 0.3]],
  refrigerant: [[0.14, 0.17, 0.22, 0.28], [0.1, 0.12, 0.15, 0.2]],
  copper: [[0.15, 0.18, 0.23, 0.3], [0.1, 0.13, 0.16, 0.21]],
  filters: [[0.3, 0.34, 0.4, 0.47], [0.21, 0.24, 0.29, 0.35]],
  "hvac-parts": [[0.32, 0.37, 0.43, 0.5], [0.24, 0.27, 0.32, 0.38]],
  bearings: [[0.3, 0.34, 0.4, 0.47], [0.22, 0.25, 0.3, 0.36]],
  belts: [[0.32, 0.36, 0.42, 0.49], [0.23, 0.26, 0.31, 0.37]],
  valves: [[0.25, 0.29, 0.34, 0.41], [0.18, 0.21, 0.25, 0.31]],
  fasteners: [[0.34, 0.39, 0.45, 0.52], [0.25, 0.29, 0.34, 0.4]],
  mro: [[0.29, 0.33, 0.39, 0.46], [0.21, 0.24, 0.29, 0.35]],
};

const byTier = ([key, contract, standard, counter]: [number, number, number, number]): Record<
  Tier,
  number
> => ({ key, contract, standard, counter });

export const DEFAULT_MARGIN_RULES = Object.fromEntries(
  (Object.entries(TABLE) as [CategoryId, Row][]).map(([category, [target, floor]]) => [
    category,
    { category, target: byTier(target), floor: byTier(floor) },
  ]),
) as MarginRules;

/** Largest break first. Applied to the line's extended cost. */
export const QUANTITY_BREAKS: QuantityBreak[] = [
  { minExtendedCost: 5000, pointsOff: 0.04 },
  { minExtendedCost: 2000, pointsOff: 0.025 },
  { minExtendedCost: 750, pointsOff: 0.01 },
];
