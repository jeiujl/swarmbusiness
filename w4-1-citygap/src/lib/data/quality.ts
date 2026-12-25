import { CATEGORIES } from "../catalog";
import * as format from "../format";
import { CATEGORY_IDS, type Dataset, type GeometryIndex, type TableId, type Vacancy } from "../types";

/** A five-minute walk. */
const NEAR_TRANSIT_M = 400;

/** What each table holds, in a sentence or two, so a person can tell whether it is what they meant. */
export function factsAbout(dataset: Dataset, geometry: GeometryIndex): Record<TableId, string[]> {
  return {
    neighborhoods: aboutNeighborhoods(dataset, geometry),
    spending: aboutSpending(dataset),
    businesses: aboutBusinesses(dataset),
    vacancies: aboutVacancies(dataset),
  };
}

function aboutNeighborhoods({ neighborhoods }: Dataset, geometry: GeometryIndex): string[] {
  const people = sum(neighborhoods.map(({ population }) => population));
  const households = sum(neighborhoods.map((area) => area.households));
  const circles = neighborhoods.filter(({ id }) => geometry[id]?.origin === "derived").length;
  return [
    `${format.plural(people, "person", "people")} in ${format.plural(households, "household")}.`,
    circles === 0
      ? "All have a drawn boundary."
      : `${circles === neighborhoods.length ? "All" : format.integer(circles)} ${circles === 1 ? "is" : "are"} drawn as ${circles === 1 ? "a circle" : "circles"}, for lack of a boundary.`,
  ];
}

function aboutSpending({ neighborhoods, spending }: Dataset): string[] {
  if (spending.length === 0) return ["No rows, so every neighborhood gets a typical household budget."];
  const households = new Map(neighborhoods.map((area) => [area.id, area.households]));
  const budget = weightedMean(
    spending.map(({ neighborhoodId, perHousehold }) => [
      sum(Object.values(perHousehold)),
      households.get(neighborhoodId) ?? 0,
    ]),
  );
  const without = neighborhoods.length - spending.length;
  return [
    `The average household spends ${format.moneyExact(budget)} a year in ${format.integer(CATEGORY_IDS.length)} categories.`,
    without === 0
      ? "Every neighborhood has a row."
      : `${format.plural(without, "neighborhood")} without a row ${without === 1 ? "gets" : "get"} a typical budget.`,
  ];
}

function aboutBusinesses({ neighborhoods, businesses }: Dataset): string[] {
  if (businesses.length === 0) return ["No rows, so all spending counts as leaving."];
  const counts = CATEGORY_IDS.map((category) => ({
    phrase: CATEGORIES[category].phrase,
    count: businesses.filter((business) => business.category === category).length,
  })).sort((a, b) => b.count - a.count);
  const [most] = counts;
  const least = counts[counts.length - 1];
  const served = new Set(businesses.map(({ neighborhoodId, category }) => `${category} ${neighborhoodId}`));
  const lacking = neighborhoods.filter(({ id }) =>
    CATEGORY_IDS.some((category) => !served.has(`${category} ${id}`)),
  ).length;
  return [
    `From ${format.integer(least.count)} in ${least.phrase} to ${format.integer(most.count)} in ${most.phrase}.`,
    lacking === 0
      ? "Every neighborhood has a business in every category."
      : `${format.plural(lacking, "neighborhood")} ${lacking === 1 ? "has" : "have"} no business in at least one category.`,
  ];
}

function aboutVacancies({ vacancies }: Dataset): string[] {
  if (vacancies.length === 0) return ["No rows, so there is no storefront to simulate."];
  const near = vacancies.filter(
    ({ nearestTransit: { mode, distanceM } }) => mode !== "none" && distanceM <= NEAR_TRANSIT_M,
  ).length;
  const typical = (value: (vacancy: Vacancy) => number) => median(vacancies.map(value));
  const size = format.sqft(typical(({ sqft }) => sqft));
  const rent = format.rate(typical(({ askingRentPsf }) => askingRentPsf));
  const wait = format.days(typical(({ daysVacant }) => daysVacant));
  return [
    `A typical one has ${size} at ${rent} a square foot and has been vacant ${wait}.`,
    `${format.percent(near / vacancies.length)} are within ${format.distance(NEAR_TRANSIT_M)} of a transit stop.`,
  ];
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

/** The plain mean when nothing has any weight. */
function weightedMean(pairs: [value: number, weight: number][]): number {
  const total = sum(pairs.map(([, weight]) => weight));
  return total > 0
    ? sum(pairs.map(([value, weight]) => value * weight)) / total
    : sum(pairs.map(([value]) => value)) / pairs.length;
}

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}
