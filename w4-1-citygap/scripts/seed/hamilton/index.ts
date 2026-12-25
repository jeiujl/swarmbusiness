import type { Business, Dataset, LngLat, Vacancy } from "../../../src/lib/types";
import { SEGMENTS } from "../../../src/lib/catalog";
import { spendingOf } from "../neighborhoods";
import { SHOPS } from "./businesses";
import { HAMILTON_AREAS, HAMILTON_NEIGHBORHOODS } from "./neighborhoods";
import { positionOf, streetName } from "./streets";
import { HAMILTON_UNITS } from "./vacancies";

const plainId = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\p{M}']/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

const place = ([lng, lat]: LngLat) => ({ lat, lng });

/** A second, small city: written by hand, without a boundary file, to show that any city works. */
export function buildHamilton(): Dataset {
  const businesses: Business[] = Object.entries(SHOPS).flatMap(([neighborhoodId, shops]) =>
    shops.map(([name, segment, sizeTier, houseNumber, street]) => ({
      id: plainId(name),
      name,
      category: SEGMENTS[segment].category,
      segment,
      sizeTier,
      neighborhoodId,
      ...place(positionOf(street, houseNumber)),
      address: `${houseNumber} ${streetName(street)}`,
    })),
  );
  const vacancies: Vacancy[] = HAMILTON_UNITS.map(({ areaId, houseNumber, street, transit, ...unit }) => {
    const [name, lines, distanceM, dailyRiders, mode = "bus"] = transit;
    return {
      id: plainId([houseNumber, street, unit.unit].filter(Boolean).join(" ")),
      address: `${houseNumber} ${streetName(street)}`,
      neighborhoodId: areaId,
      ...place(positionOf(street, houseNumber)),
      ...unit,
      nearestTransit: { name, mode, lines, distanceM, dailyRiders },
    };
  });
  return {
    id: "hamilton",
    city: "Hamilton",
    source: { kind: "demo" },
    neighborhoods: [...HAMILTON_NEIGHBORHOODS],
    spending: HAMILTON_NEIGHBORHOODS.map((area, i) => spendingOf(area, HAMILTON_AREAS[i].under5)),
    businesses,
    vacancies,
  };
}
