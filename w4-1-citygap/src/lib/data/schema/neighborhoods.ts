import type { AgeMix } from "../../types";
import { slug } from "../text";
import {
  has,
  numberOf,
  textOf,
  type Cells,
  type ColumnDef,
  type TableSchema,
} from "./types";

/** Stand-ins for a city that was not measured in detail: Canadian city averages, rounded. */
const TYPICAL = {
  householdSize: 2.4,
  householdIncome: 84_000,
  peoplePerSqKm: 4_500,
  workersPerResident: 0.3,
  transitScore: 50,
  growthRate: 0.04,
  ageMix: { under15: 0.14, youth15to24: 0.12, adult25to44: 0.31, adult45to64: 0.26, senior65plus: 0.17 },
} as const;

const AGE_COLUMNS: readonly { key: string; group: keyof AgeMix; label: string; aliases: string[] }[] = [
  {
    key: "age_under_15",
    group: "under15",
    label: "under 15",
    aliases: ["age mix under 15", "under 15", "0 to 14", "0-14", "age 0 to 14", "ages 0-14", "children"],
  },
  {
    key: "age_15_to_24",
    group: "youth15to24",
    label: "15 to 24",
    aliases: ["age mix youth 15 to 24", "15 to 24", "15-24", "ages 15-24", "youth"],
  },
  {
    key: "age_25_to_44",
    group: "adult25to44",
    label: "25 to 44",
    aliases: ["age mix adult 25 to 44", "25 to 44", "25-44", "ages 25-44"],
  },
  {
    key: "age_45_to_64",
    group: "adult45to64",
    label: "45 to 64",
    aliases: ["age mix adult 45 to 64", "45 to 64", "45-64", "ages 45-64"],
  },
  {
    key: "age_65_plus",
    group: "senior65plus",
    label: "65 and over",
    aliases: ["age mix senior 65 plus", "65 plus", "65+", "65 and over", "65 and older", "seniors", "ages 65+"],
  },
];

export const AGE_KEYS = AGE_COLUMNS.map(({ key }) => key);

const SHARE = { type: "share", unit: "share", min: 0, max: 1 } as const;

const columns: readonly ColumnDef[] = [
  {
    key: "id",
    type: "text",
    example: "the-junction",
    description: "Short name the other tables can refer to. It also finds the drawn boundary of a Toronto neighborhood.",
    aliases: ["neighborhood id", "area id", "neighborhood code", "code"],
    maxLength: 80,
    fallback: { text: "Made from the name", value: (cells) => slug(textOf(cells, "name")) },
  },
  {
    key: "name",
    type: "text",
    required: true,
    example: "The Junction",
    description: "The name people use. Each one once.",
    aliases: ["neighborhood", "neighborhood name", "area name", "community", "community name"],
    maxLength: 60,
  },
  {
    key: "district",
    type: "text",
    example: "West End",
    description: "Broad part of the city, used to group long lists.",
    aliases: ["borough", "region", "ward", "part of city", "sector"],
    maxLength: 40,
    fallback: { text: "The name of the city", value: () => undefined },
  },
  {
    key: "lat",
    type: "latitude",
    required: true,
    unit: "degrees",
    example: "43.6655",
    description: "Latitude of the middle of the neighborhood.",
    aliases: ["latitude", "y", "centroid lat", "center lat"],
  },
  {
    key: "lng",
    type: "longitude",
    required: true,
    unit: "degrees",
    example: "-79.4705",
    description: "Longitude of the middle. West of Greenwich, so it starts with a minus sign.",
    aliases: ["longitude", "lon", "long", "x", "centroid lng", "center lng"],
  },
  {
    key: "area_sq_km",
    type: "number",
    unit: "km²",
    example: "2.6",
    description: "Land area. It sets how large the neighborhood is drawn when there is no boundary.",
    aliases: ["area km2", "area", "land area", "land area in square kilometers", "square kilometers", "sq km", "km2"],
    min: 0.01,
    max: 10_000,
    usual: [0.1, 60],
    hint: "Write square kilometers, such as 2.6.",
    fallback: {
      text: "Population at 4,500 people per km²",
      value: (cells) =>
        Math.max(0.3, Number((numberOf(cells, "population") / TYPICAL.peoplePerSqKm).toFixed(2))),
    },
  },
  {
    key: "population",
    type: "integer",
    required: true,
    unit: "people",
    example: "14600",
    description: "People who live here.",
    aliases: ["pop", "residents", "people", "total population", "population 2021"],
    min: 0,
    max: 5_000_000,
    usual: [300, 200_000],
  },
  {
    key: "households",
    type: "integer",
    unit: "households",
    example: "6300",
    description: "Private households. Spending is counted per household.",
    aliases: ["total households", "private households", "occupied dwellings", "dwellings"],
    min: 0,
    max: 2_500_000,
    fallback: {
      text: "Population divided by household size, or by 2.4",
      value: (cells) => {
        const size = has(cells, "household_size") ? numberOf(cells, "household_size") : TYPICAL.householdSize;
        return Math.round(numberOf(cells, "population") / size);
      },
    },
  },
  {
    key: "median_household_income",
    type: "money",
    required: true,
    unit: "$ a year",
    example: "98000",
    description: "Median household income before tax. Can be left out where nobody lives.",
    aliases: ["median income", "household income", "income", "median total household income", "average household income"],
    min: 1_000,
    max: 5_000_000,
    usual: [25_000, 350_000],
    hint: "Write whole dollars a year, such as 98000, not thousands.",
    fallback: {
      text: "$84,000, only where nobody lives",
      value: (cells) => (cells.population === 0 ? TYPICAL.householdIncome : undefined),
    },
  },
  ...AGE_COLUMNS.map(
    ({ key, group, label, aliases }): ColumnDef => ({
      key,
      type: "share",
      unit: "share",
      example: { under15: "0.15", youth15to24: "0.08", adult25to44: "0.38", adult45to64: "0.26", senior65plus: "0.13" }[
        group
      ],
      description: `Share of people aged ${label}. The five age columns can also hold percentages or counts, and are fitted to 100%.`,
      aliases,
      min: 0,
      partOfWhole: true,
      fallback: { text: "A typical city's age mix, for all five", value: () => TYPICAL.ageMix[group] },
    }),
  ),
  {
    key: "household_size",
    type: "number",
    unit: "people",
    example: "2.3",
    description: "People per household.",
    aliases: ["average household size", "avg household size", "people per household", "persons per household"],
    min: 0.5,
    max: 20,
    usual: [1.1, 6],
    fallback: {
      text: "Population divided by households",
      value: (cells) => {
        const households = numberOf(cells, "households");
        const size = households > 0 ? numberOf(cells, "population") / households : TYPICAL.householdSize;
        return Number(Math.min(20, Math.max(0.5, size)).toFixed(2));
      },
    },
  },
  {
    key: "daytime_workers",
    type: "integer",
    unit: "people",
    example: "5400",
    description: "People who work here on a typical weekday. They buy lunch, coffee and errands.",
    aliases: ["workers", "jobs", "employment", "employees", "daytime population"],
    min: 0,
    max: 3_000_000,
    fallback: {
      text: "3 for every 10 residents",
      value: (cells) => Math.round(numberOf(cells, "population") * TYPICAL.workersPerResident),
    },
  },
  {
    key: "transit_score",
    type: "integer",
    unit: "0 to 100",
    example: "78",
    description: "0 where everyone drives, 100 where several frequent lines are a short walk away.",
    aliases: ["transit", "transit rating"],
    min: 0,
    max: 100,
    fallback: { text: "50, the middle of the scale", value: () => TYPICAL.transitScore },
  },
  {
    key: "growth_rate",
    type: "share",
    unit: "share",
    example: "0.06",
    description: "Expected population growth over five years. Negative where people are leaving.",
    aliases: ["growth", "population growth", "five year growth", "5 year growth", "expected growth"],
    min: -0.9,
    max: 5,
    usual: [-0.2, 0.6],
    hint: "Write 0.06 or 6% for six percent over five years.",
    fallback: { text: "4% over five years", value: () => TYPICAL.growthRate },
  },
  {
    key: "renter_share",
    ...SHARE,
    example: "0.52",
    description: "Share of households that rent.",
    aliases: ["renters", "renter", "renter households", "percent renters", "tenants"],
  },
  {
    key: "one_person_share",
    ...SHARE,
    example: "0.36",
    description: "Share of households with one person.",
    aliases: ["one person households", "single person households", "living alone"],
  },
  {
    key: "character",
    type: "text",
    example: "Brick main street on Dundas West with breweries and design shops in former rail buildings.",
    description: "One sentence about the place, for a leasing conversation.",
    aliases: ["description", "about", "summary"],
    maxLength: 240,
  },
];

export const NEIGHBORHOODS: TableSchema<"neighborhoods"> = {
  id: "neighborhoods",
  label: "Neighborhoods",
  singular: "neighborhood",
  plural: "neighborhoods",
  row: "One neighborhood, with the people who live and work there.",
  maxRows: 600,
  columns,
  toRecord: (cells) => ({
    id: textOf(cells, "id"),
    name: textOf(cells, "name"),
    district: textOf(cells, "district"),
    centroid: [numberOf(cells, "lng"), numberOf(cells, "lat")],
    areaSqKm: numberOf(cells, "area_sq_km"),
    population: numberOf(cells, "population"),
    households: numberOf(cells, "households"),
    medianHouseholdIncome: numberOf(cells, "median_household_income"),
    ageMix: Object.fromEntries(
      AGE_COLUMNS.map(({ key, group }) => [group, numberOf(cells, key)]),
    ) as unknown as AgeMix,
    householdSize: numberOf(cells, "household_size"),
    daytimeWorkers: numberOf(cells, "daytime_workers"),
    transitScore: numberOf(cells, "transit_score"),
    growthRate: numberOf(cells, "growth_rate"),
    ...(has(cells, "renter_share") && { renterShare: numberOf(cells, "renter_share") }),
    ...(has(cells, "one_person_share") && { onePersonShare: numberOf(cells, "one_person_share") }),
    ...(has(cells, "character") && { character: textOf(cells, "character") }),
  }),
  toCells: (area): Cells => ({
    id: area.id,
    name: area.name,
    district: area.district,
    lat: area.centroid[1],
    lng: area.centroid[0],
    area_sq_km: area.areaSqKm,
    population: area.population,
    households: area.households,
    median_household_income: area.medianHouseholdIncome,
    ...Object.fromEntries(AGE_COLUMNS.map(({ key, group }) => [key, area.ageMix[group]])),
    household_size: area.householdSize,
    daytime_workers: area.daytimeWorkers,
    transit_score: area.transitScore,
    growth_rate: area.growthRate,
    renter_share: area.renterShare,
    one_person_share: area.onePersonShare,
    character: area.character,
  }),
};
