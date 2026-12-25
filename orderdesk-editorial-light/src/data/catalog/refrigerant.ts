import type { Sku } from "@/lib/types";
import { item, type Family, type OnHand } from "./build";

/** Cylinders are sold by gas and weight, so they carry our own numbers. Buying them takes a Section 608 card. */
const CYLINDER = {
  category: "refrigerant", kind: "refrigerant", uom: "CYL", leadDays: 4, listAt: 1.46, compliance: "epa-608",
} as const;
const NATIONAL = { ...CYLINDER, code: "NRI", brand: "National Refrigerants" } as const;
const CHEMOURS = { ...CYLINDER, code: "CHE", brand: "Chemours" } as const;

const cylinder = (
  family: Family,
  gas: string,
  weightLb: number,
  cost: number,
  stock: OnHand,
  said: string[],
  more = "",
): Sku => {
  const number = gas.slice(2).toUpperCase();
  const short = number.toLowerCase();
  return item(
    family,
    `R${number}-${weightLb}`,
    `REFRIGERANT R-${number} ${weightLb}LB CYLINDER${more}`,
    { refrigerant: gas, weightLb },
    cost,
    stock,
    { aliases: [`${short} jug`, `${short} freon`, ...said] },
  );
};

export const REFRIGERANT: Sku[] = [
  cylinder(NATIONAL, "R-410A", 25, 268, [38, 24, 17], ["puron", "drum of 410"]),
  cylinder(CHEMOURS, "R-454B", 20, 396, [21, 13, 6], ["xl41", "opteon xl41"], " A2L"),
  cylinder(NATIONAL, "R-32", 20, 244, [12, 9, 4], ["r32 a2l"], " A2L"),
  cylinder(NATIONAL, "R-22", 30, 784, [5, 3, 2], ["reclaimed 22", "r22 drum"], " RECLAIMED"),
  cylinder(NATIONAL, "R-134a", 30, 218, [16, 11, 7], ["drum of 134a"]),
  cylinder(NATIONAL, "R-404A", 24, 292, [14, 12, 5], ["drum of 404"]),
  cylinder(NATIONAL, "R-407C", 25, 276, [6, 4, 0], ["drum of 407c"]),
  cylinder(NATIONAL, "R-407A", 25, 258, [4, 3, 0], ["drum of 407a"]),
  cylinder(NATIONAL, "R-448A", 25, 334, [6, 7, 2], ["n40", "solstice n40"]),
  cylinder(CHEMOURS, "R-449A", 25, 341, [5, 6, 2], ["xp40", "opteon xp40"]),
  cylinder(CHEMOURS, "R-422D", 25, 412, [4, 2, 1], ["mo29", "freon mo29"]),
  cylinder(CHEMOURS, "R-438A", 25, 436, [3, 2, 2], ["mo99", "freon mo99"]),
  cylinder(NATIONAL, "R-507", 25, 284, [0, 0, 0], ["az50", "507a jug"]),
  cylinder(CHEMOURS, "R-513A", 25, 402, [2, 1, 0], ["xp10", "opteon xp10"]),
];
