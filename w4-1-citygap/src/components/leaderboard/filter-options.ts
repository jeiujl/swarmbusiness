import { USES } from "@/lib/catalog";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import type { FilterId, LeaderboardFilters } from "@/lib/report/leaderboard-view";
import { USE_IDS } from "@/lib/types";

/** The choices behind each filter. Ranges are presets, because a broker asks for "under $35". */

export type SelectFilterId = Exclude<FilterId, "query" | "shortlist">;

export interface FilterOption {
  /** Unique within its filter. */
  value: string;
  label: string;
  /** What choosing it changes. */
  set: Partial<LeaderboardFilters>;
}

export interface OptionGroup {
  /** Heading inside the list. Left out for options that stand on their own. */
  label?: string;
  options: FilterOption[];
}

export interface SelectFilter {
  id: SelectFilterId;
  /** Carries the unit, so the options can be plain numbers. */
  label: string;
  /** The first option switches the filter off. */
  groups: OptionGroup[];
}

const RENTS = [25, 30, 35, 45, 60];
const PAYBACKS = [24, 36, 48, 60, 84];
const VACANT_DAYS = [30, 90, 180, 365];
/** Neighboring bands share their limit, so a unit of exactly 3,000 sq ft shows in both. */
const SIZE_LIMITS = [1500, 3000, 6000, 10_000];

function option(label: string, set: FilterOption["set"], value = label): FilterOption {
  return { value, label, set };
}

function sizeOptions(): FilterOption[] {
  const last = SIZE_LIMITS.length - 1;
  return [
    option("Any", { minSqft: null, maxSqft: null }),
    option(`Up to ${format.integer(SIZE_LIMITS[0])}`, { minSqft: null, maxSqft: SIZE_LIMITS[0] }),
    ...SIZE_LIMITS.slice(0, last).map((min, i) =>
      option(`${format.integer(min)} to ${format.integer(SIZE_LIMITS[i + 1])}`, {
        minSqft: min,
        maxSqft: SIZE_LIMITS[i + 1],
      }),
    ),
    option(`${format.integer(SIZE_LIMITS[last])} or more`, {
      minSqft: SIZE_LIMITS[last],
      maxSqft: null,
    }),
  ];
}

function placeOption(label: string, place: string): FilterOption {
  return option(label, { place }, place);
}

/** Districts and neighborhoods with at least one storefront, by name. */
function placeGroups(model: CityModel): OptionGroup[] {
  const districts = new Map<string, Map<string, string>>();
  for (const { neighborhoodId } of model.dataset.vacancies) {
    const area = model.neighborhoodById.get(neighborhoodId);
    if (!area) continue;
    const areas = districts.get(area.district) ?? new Map<string, string>();
    districts.set(area.district, areas.set(area.id, area.name));
  }
  return [...districts]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([district, areas]) => ({
      label: district,
      options: [
        placeOption(`All of ${district}`, `district:${district}`),
        ...[...areas]
          .sort(([, a], [, b]) => a.localeCompare(b))
          .map(([id, name]) => placeOption(name, `area:${id}`)),
      ],
    }));
}

export function selectFilters(model: CityModel): SelectFilter[] {
  const single = (id: SelectFilterId, label: string, options: FilterOption[]): SelectFilter => ({
    id,
    label,
    groups: [{ options }],
  });
  return [
    single("use", "Business type", [
      option("Any", { use: "any" }),
      ...USE_IDS.map((use) => option(USES[use].label, { use })),
    ]),
    {
      id: "place",
      label: "Neighborhood",
      groups: [{ options: [placeOption("Any", "any")] }, ...placeGroups(model)],
    },
    single("fit", "Fit", [
      option("Any", { fit: "any" }),
      option("Workable or strong", { fit: "workable" }),
      option("Strong", { fit: "strong" }),
    ]),
    single("size", "Size, sq ft", sizeOptions()),
    single("rent", "Asking rent, sq ft", [
      option("Any", { maxRentPsf: null }),
      ...RENTS.map((rent) => option(`Up to ${format.moneyExact(rent)}`, { maxRentPsf: rent })),
    ]),
    single("payback", "Payback, months", [
      option("Any", { maxPaybackMonths: null }),
      ...PAYBACKS.map((months) =>
        option(`Up to ${format.integer(months)}`, { maxPaybackMonths: months }),
      ),
    ]),
    single("daysVacant", "Days vacant", [
      option("Any", { minDaysVacant: null }),
      ...VACANT_DAYS.map((days) =>
        option(`${format.integer(days)} or more`, { minDaysVacant: days }),
      ),
    ]),
  ];
}

export function optionsOf({ groups }: SelectFilter): FilterOption[] {
  return groups.flatMap(({ options }) => options);
}

/** The option that is in force. Undefined when none is, such as for a neighborhood not in the city. */
export function chosenOption(
  filter: SelectFilter,
  filters: LeaderboardFilters,
): FilterOption | undefined {
  return optionsOf(filter).find(({ set }) =>
    Object.entries(set).every(([key, value]) => filters[key as keyof typeof set] === value),
  );
}

/** Drops a neighborhood that the current dataset does not have, such as after an import. */
export function usableFilters(
  filters: LeaderboardFilters,
  selects: SelectFilter[],
): LeaderboardFilters {
  const places = selects.find(({ id }) => id === "place");
  return places && !chosenOption(places, filters) ? { ...filters, place: "any" } : filters;
}
