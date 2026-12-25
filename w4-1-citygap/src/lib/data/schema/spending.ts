import { CATEGORIES } from "../../catalog";
import { ASSUMPTIONS } from "../../engine/assumptions";
import { moneyExact } from "../../format";
import { CATEGORY_IDS, type CategoryId, type SpendingProfile } from "../../types";
import { numberOf, textOf, type Cells, type ColumnDef, type TableSchema } from "./types";

const ALIASES: Record<CategoryId, readonly string[]> = {
  groceries: ["grocery", "food at home", "food from stores", "food purchased from stores"],
  restaurants: ["dining", "eating out", "food away from home", "food purchased from restaurants", "food services"],
  fitness: ["recreation", "gym", "gyms", "sports", "sports and recreation"],
  clinics: ["personal care", "clinic", "health", "health and personal care", "health care"],
  laundry: ["household services", "laundry and dry cleaning", "dry cleaning"],
  pharmacy: ["drugs", "medicine", "medicines and pharmacy products", "prescriptions"],
  childcare: ["child care", "daycare", "day care"],
};

const EXAMPLES: Record<CategoryId, string> = {
  groceries: "8450",
  restaurants: "3900",
  fitness: "820",
  clinics: "1700",
  laundry: "610",
  pharmacy: "1120",
  childcare: "1350",
};

const columns: readonly ColumnDef[] = [
  {
    key: "neighborhood",
    type: "text",
    required: true,
    example: "the-junction",
    description: "Id or name of a neighborhood. Each one once.",
    aliases: ["neighborhood id", "neighborhood name", "name", "id", "area", "area name"],
    maxLength: 80,
  },
  ...CATEGORY_IDS.map((category): ColumnDef => {
    const { defaultSpend } = ASSUMPTIONS.categories[category];
    const { label, phrase } = CATEGORIES[category];
    return {
      key: category,
      type: "money",
      unit: "$ a year",
      example: EXAMPLES[category],
      description: `What an average household spends on ${phrase} in a year, wherever the shop is.`,
      aliases: [label, `per household ${category}`, ...ALIASES[category]],
      min: 0,
      max: 200_000,
      usual: [50, 40_000],
      hint: "Write dollars per household per year.",
      fallback: { text: `${moneyExact(defaultSpend)}, a typical household`, value: () => defaultSpend },
    };
  }),
];

export const SPENDING: TableSchema<"spending"> = {
  id: "spending",
  label: "Spending",
  singular: "spending profile",
  plural: "spending profiles",
  row: "One neighborhood, with what its average household spends in each category.",
  maxRows: 600,
  columns,
  toRecord: (cells) => ({
    neighborhoodId: textOf(cells, "neighborhood"),
    perHousehold: Object.fromEntries(
      CATEGORY_IDS.map((category) => [category, numberOf(cells, category)]),
    ) as SpendingProfile["perHousehold"],
  }),
  toCells: ({ neighborhoodId, perHousehold }): Cells => ({ neighborhood: neighborhoodId, ...perHousehold }),
};
