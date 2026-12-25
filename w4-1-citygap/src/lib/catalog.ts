import type {
  CategoryId,
  FrontageType,
  SegmentId,
  SizeTier,
  UnitCondition,
  UseId,
  Viability,
} from "./types";

/** Names and copy for the fixed vocabulary. Numbers live in `engine/assumptions`. */

export interface CategoryDef {
  id: CategoryId;
  label: string;
  /** For tight columns and map legends. */
  shortLabel: string;
  /** Lower case, for the middle of a sentence. */
  phrase: string;
  /** The simulator use that serves this category. */
  use: UseId;
}

export const CATEGORIES: Record<CategoryId, CategoryDef> = {
  groceries: {
    id: "groceries",
    label: "Groceries",
    shortLabel: "Groceries",
    phrase: "groceries",
    use: "grocery",
  },
  restaurants: {
    id: "restaurants",
    label: "Restaurants and coffee",
    shortLabel: "Food and coffee",
    phrase: "restaurants and coffee",
    use: "coffee",
  },
  fitness: {
    id: "fitness",
    label: "Fitness and recreation",
    shortLabel: "Fitness",
    phrase: "fitness and recreation",
    use: "gym",
  },
  clinics: {
    id: "clinics",
    label: "Personal care and clinics",
    shortLabel: "Care and clinics",
    phrase: "personal care and clinics",
    use: "clinic",
  },
  laundry: {
    id: "laundry",
    label: "Laundry and household services",
    shortLabel: "Laundry",
    phrase: "laundry and household services",
    use: "laundromat",
  },
  pharmacy: {
    id: "pharmacy",
    label: "Pharmacy",
    shortLabel: "Pharmacy",
    phrase: "pharmacy",
    use: "pharmacy",
  },
  childcare: {
    id: "childcare",
    label: "Childcare",
    shortLabel: "Childcare",
    phrase: "childcare",
    use: "childcare",
  },
};

export interface UseDef {
  id: UseId;
  label: string;
  /** With its article: "a coffee shop". */
  phrase: string;
  plural: string;
  /** What to call the existing businesses that compete with it: "café", "cafés". */
  rival: string;
  rivalPlural: string;
  category: CategoryId;
  /** The five uses the storefront comparison always shows. The others are extras. */
  core: boolean;
}

export const USES: Record<UseId, UseDef> = {
  coffee: {
    id: "coffee",
    label: "Coffee shop",
    phrase: "a coffee shop",
    plural: "coffee shops",
    rival: "café",
    rivalPlural: "cafés",
    category: "restaurants",
    core: true,
  },
  gym: {
    id: "gym",
    label: "Gym",
    phrase: "a gym",
    plural: "gyms",
    rival: "gym or studio",
    rivalPlural: "gyms and studios",
    category: "fitness",
    core: true,
  },
  grocery: {
    id: "grocery",
    label: "Small-format grocery",
    phrase: "a small-format grocery",
    plural: "grocery stores",
    rival: "food shop",
    rivalPlural: "food shops",
    category: "groceries",
    core: true,
  },
  clinic: {
    id: "clinic",
    label: "Specialty clinic",
    phrase: "a specialty clinic",
    plural: "clinics",
    rival: "clinic",
    rivalPlural: "clinics",
    category: "clinics",
    core: true,
  },
  laundromat: {
    id: "laundromat",
    label: "Laundromat",
    phrase: "a laundromat",
    plural: "laundromats",
    rival: "laundromat",
    rivalPlural: "laundromats",
    category: "laundry",
    core: true,
  },
  pharmacy: {
    id: "pharmacy",
    label: "Pharmacy",
    phrase: "a pharmacy",
    plural: "pharmacies",
    rival: "pharmacy",
    rivalPlural: "pharmacies",
    category: "pharmacy",
    core: false,
  },
  childcare: {
    id: "childcare",
    label: "Childcare center",
    phrase: "a childcare center",
    plural: "childcare centers",
    rival: "childcare center",
    rivalPlural: "childcare centers",
    category: "childcare",
    core: false,
  },
};

export const SEGMENTS: Record<SegmentId, { label: string; category: CategoryId }> = {
  supermarket: { label: "Supermarket", category: "groceries" },
  "small-grocer": { label: "Small grocer", category: "groceries" },
  greengrocer: { label: "Fruit and vegetable shop", category: "groceries" },
  "specialty-food": { label: "Specialty food", category: "groceries" },
  convenience: { label: "Convenience store", category: "groceries" },
  cafe: { label: "Café", category: "restaurants" },
  "bakery-cafe": { label: "Bakery café", category: "restaurants" },
  restaurant: { label: "Restaurant", category: "restaurants" },
  takeout: { label: "Takeout", category: "restaurants" },
  bar: { label: "Bar", category: "restaurants" },
  gym: { label: "Gym", category: "fitness" },
  studio: { label: "Fitness studio", category: "fitness" },
  "martial-arts": { label: "Martial arts", category: "fitness" },
  recreation: { label: "Recreation", category: "fitness" },
  medical: { label: "Medical clinic", category: "clinics" },
  dental: { label: "Dental clinic", category: "clinics" },
  physio: { label: "Physiotherapy", category: "clinics" },
  optical: { label: "Optical", category: "clinics" },
  salon: { label: "Hair and nails", category: "clinics" },
  barber: { label: "Barber", category: "clinics" },
  spa: { label: "Spa", category: "clinics" },
  laundromat: { label: "Laundromat", category: "laundry" },
  "dry-cleaner": { label: "Dry cleaner", category: "laundry" },
  tailor: { label: "Tailor and alterations", category: "laundry" },
  repair: { label: "Repairs", category: "laundry" },
  pharmacy: { label: "Pharmacy", category: "pharmacy" },
  daycare: { label: "Childcare center", category: "childcare" },
  preschool: { label: "Preschool", category: "childcare" },
  "after-school": { label: "After-school program", category: "childcare" },
};

export const SIZE_TIER_LABELS: Record<SizeTier, string> = {
  small: "Small",
  medium: "Medium",
  large: "Large",
};

export const FRONTAGE_LABELS: Record<FrontageType, string> = {
  corner: "Corner",
  "main-street": "Main street",
  "side-street": "Side street",
  "condo-podium": "Condo podium",
  plaza: "Plaza",
  mall: "Mall",
  "transit-concourse": "Transit concourse",
  standalone: "Standalone building",
};

/** For the middle of a sentence, "starting from a finished shell". */
export const CONDITION_PHRASES: Record<UnitCondition, string> = {
  shell: "a bare shell",
  "vanilla-box": "a finished shell",
  "second-generation": "a previously fitted unit",
  turnkey: "a move-in ready unit",
};

export const CONDITION_LABELS: Record<UnitCondition, string> = {
  shell: "Bare shell",
  "vanilla-box": "Finished shell",
  "second-generation": "Previously fitted",
  turnkey: "Move-in ready",
};

export const VIABILITY_LABELS: Record<Viability, string> = {
  strong: "Strong fit",
  workable: "Workable",
  weak: "Weak fit",
  blocked: "Ruled out",
};
