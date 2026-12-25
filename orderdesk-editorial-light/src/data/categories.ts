import type { CategoryId, Division, Tier } from "@/lib/types";

export interface Category {
  id: CategoryId;
  label: string;
  division: Division;
}

export const CATEGORIES: Category[] = [
  { id: "breakers", label: "Circuit breakers", division: "electrical" },
  { id: "wire", label: "Wire and cable", division: "electrical" },
  { id: "conduit", label: "Conduit and fittings", division: "electrical" },
  { id: "boxes", label: "Boxes and covers", division: "electrical" },
  { id: "devices", label: "Wiring devices", division: "electrical" },
  { id: "fuses", label: "Fuses", division: "electrical" },
  { id: "motor-control", label: "Motor control", division: "electrical" },
  { id: "lighting", label: "Lighting", division: "electrical" },
  { id: "disconnects", label: "Disconnects and enclosures", division: "electrical" },
  { id: "capacitors", label: "Capacitors", division: "hvac" },
  { id: "hvac-motors", label: "HVAC motors", division: "hvac" },
  { id: "thermostats", label: "Thermostats", division: "hvac" },
  { id: "refrigerant", label: "Refrigerant", division: "hvac" },
  { id: "copper", label: "Copper tube and fittings", division: "hvac" },
  { id: "filters", label: "Filters", division: "hvac" },
  { id: "hvac-parts", label: "HVAC repair parts", division: "hvac" },
  { id: "bearings", label: "Bearings", division: "industrial" },
  { id: "belts", label: "Belts and sheaves", division: "industrial" },
  { id: "valves", label: "Valves and fittings", division: "industrial" },
  { id: "fasteners", label: "Fasteners and anchors", division: "industrial" },
  { id: "mro", label: "Shop supplies", division: "industrial" },
];

export const CATEGORY_BY_ID = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  CategoryId,
  Category
>;

export const DIVISION_LABEL: Record<Division, string> = {
  electrical: "Electrical",
  hvac: "HVAC",
  industrial: "Industrial",
};

export const TIERS: Tier[] = ["key", "contract", "standard", "counter"];

export const TIER_LABEL: Record<Tier, string> = {
  key: "Key account",
  contract: "Contract",
  standard: "Standard",
  counter: "Counter",
};
