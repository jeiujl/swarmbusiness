import type { FrontageType, NearestTransit, Neighborhood, UnitCondition, Vacancy } from "../../src/lib/types";
import { AREA_INPUTS } from "./area-inputs";
import { fabricOf, FLOOD_PRONE, HAS_EMPLOYMENT_LANDS, MALL_STREETS, type Fabric } from "./fabric";
import { addresses, type PooledAddress, type RoadClass } from "./inputs";
import { crossing, streetOnSign } from "./names/places";
import { random, type Random } from "./random";
import { toNearest } from "./rounding";
import { STOREFRONT_KINDS, type Option, type StorefrontKind, type StorefrontKindId } from "./storefronts";
import { footTraffic, isShoppingStreet } from "./streets";
import { WRITTEN_VACANCIES, writtenAddress } from "./written-vacancies";
import { zoningFor, type ZoningRuleId } from "./zoning";

const KINDS = Object.entries(STOREFRONT_KINDS) as [StorefrontKindId, StorefrontKind][];

/** Streets where an empty unit rarely lasts. */
const FEW_VACANCIES = new Set(["bloor-west-village", "roncesvalles", "lawrence-park", "humber-valley"]);

/** Near enough to a stop or a station to be on its corner, meters. */
const AT_THE_CORNER_M = 45;

const FRONTAGE_RENT: Partial<Record<FrontageType, number>> = { corner: 1.08, plaza: 0.98 };
const ROAD_RENT: Record<RoadClass, number> = { major: 1, minor: 0.97, collector: 0.92, local: 0.88 };
const CONDITION_RENT: Record<UnitCondition, number> = {
  shell: 0.96, "vanilla-box": 1, "second-generation": 1.02, turnkey: 1.08,
};

/** Off the main streets, the by-law puts the same shops in a parking-lot plaza. */
const SUBURBAN_EQUIVALENT: Partial<Record<ZoningRuleId, ZoningRuleId>> = {
  mainStreet: "plaza",
  restaurantCap: "plaza",
  heritage: "localStrip",
  backsOntoHouses: "plazaParkingLimit",
};

const slug = (text: string) => text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const vacancyId = (address: string, unit?: string) => slug(unit ? `${address} ${unit}` : address);
const label = (address: PooledAddress) => `${address.number} ${address.street}`;
const logBetween = (rng: Random, [min, max]: readonly [number, number]) =>
  Math.exp(rng.between(Math.log(min), Math.log(max)));

function transitOf({ transit }: PooledAddress): NearestTransit {
  return transit.mode === "none" ? { ...transit, name: "No stop within walking distance" } : transit;
}

/** Bigger units rent for less per square foot. */
const sizeRent = (sqft: number) => Math.min(1.2, Math.max(0.6, (1_800 / sqft) ** 0.17));

function roundSize(sqft: number): number {
  if (sqft < 2_000) return toNearest(sqft, 10);
  if (sqft < 5_000) return toNearest(sqft, 25);
  return toNearest(sqft, sqft < 12_000 ? 50 : 100);
}

function isPossible(kind: StorefrontKind, areaId: string): boolean {
  if (kind.only === "mall") return areaId in MALL_STREETS;
  if (kind.only === "employment") return HAS_EMPLOYMENT_LANDS.has(areaId);
  if (kind.only === "station") return addresses[areaId].some(isAtStation);
  return true;
}

const isAtStation = ({ transit }: PooledAddress) =>
  transit.mode === "rail" && transit.distanceM <= AT_THE_CORNER_M;
const isAtCorner = (address: PooledAddress) =>
  address.transit.distanceM <= AT_THE_CORNER_M && crossing(address) !== null;

const isDense = (fabric: Fabric) => fabric === "core" || fabric === "condo";

/** Between towers the smaller streets carry shops as well. In a mall only its own streets count. */
function isOnRightStreet({ road, street }: PooledAddress, kind: StorefrontKind, areaId: string): boolean {
  if (kind.only === "mall") return MALL_STREETS[areaId].includes(street);
  return kind.roads.includes(road) || (road === "collector" && kind.roads.includes("minor") && isDense(fabricOf(areaId)));
}

const isSideStreet = ({ road }: PooledAddress) => road === "collector" || road === "local";

/** Main-street shops stand on the shopping street, inside its business improvement area. */
function chooseAddress(
  areaId: string,
  taken: ReadonlySet<PooledAddress>,
  kind: StorefrontKind,
  frontage: FrontageType,
  rng: Random,
): PooledAddress | null {
  const onStreet = frontage === "main-street" || frontage === "corner";
  const pull = (address: PooledAddress) =>
    (address.district ? (onStreet ? 5 : 0.5) : 1) * (isShoppingStreet(areaId, address.street) ? 2.5 : 1);
  const choices = addresses[areaId]
    .filter((address) => !taken.has(address) && isOnRightStreet(address, kind, areaId))
    .filter((address) => frontage !== "corner" || isAtCorner(address))
    .filter((address) => frontage !== "transit-concourse" || isAtStation(address))
    .filter((address) => frontage !== "side-street" || isSideStreet(address))
    .map((address) => [address, footTraffic(address) * pull(address)] as const);
  return choices.length > 0 ? rng.weighted(choices) : null;
}

/** Where buildings stand wall to wall there is no plaza, unless the storefront is nothing else. */
function frontagesFor(kind: StorefrontKind, fabric: Fabric): StorefrontKind["frontage"] {
  if (fabric === "tower" || fabric === "suburban" || kind.frontage.length === 1) return kind.frontage;
  return kind.frontage.filter(([type]) => type !== "plaza");
}

function chooseZoning(
  kind: StorefrontKind,
  frontage: FrontageType,
  fabric: Fabric,
  areaId: string,
  sqft: number,
  rng: Random,
): ZoningRuleId {
  const drawn = rng.weighted(kind.zoning);
  const isOrdinary = drawn in SUBURBAN_EQUIVALENT || drawn === "plaza" || drawn === "plazaParkingLimit";
  if (!isOrdinary) return drawn;
  if (frontage === "condo-podium" && fabric !== "core") return "podium";
  if (FLOOD_PRONE.has(areaId) && rng.chance(0.5)) return "floodPlain";
  if (fabric === "core") return drawn === "heritage" ? drawn : "downtown";
  if (fabric === "tower" && sqft < 4_500 && rng.chance(0.4)) return "towerBase";
  if (fabric === "tower" || fabric === "suburban") return SUBURBAN_EQUIVALENT[drawn] ?? drawn;
  return drawn;
}

interface Facts {
  areaId: string;
  fabric: Fabric;
  address: PooledAddress;
  sqft: number;
  frontageFt: number;
  previousUse?: string;
}

function applies(option: Option, { address, areaId, fabric, sqft, previousUse }: Omit<Facts, "frontageFt">): boolean {
  if (typeof option === "string") return true;
  const { after, areas, fabric: fabrics, from = 0, oldRow, upTo = Infinity } = option;
  const isInOldRow = (fabric === "main-street" || fabric === "core") && isShoppingStreet(areaId, address.street);
  return (
    sqft >= from &&
    sqft <= upTo &&
    (!oldRow || isInOldRow) &&
    (!fabrics || fabrics.includes(fabric)) &&
    (!areas || areas.includes(areaId)) &&
    (!after || (previousUse !== undefined && after.includes(previousUse)))
  );
}

const textOf = (option: Option) => (typeof option === "string" ? option : option.text);

function describe(kind: StorefrontKind, facts: Facts, rng: Random): string[] {
  const { fabric, address, sqft, frontageFt } = facts;
  const values: Record<string, () => string | number> = {
    front: () => frontageFt,
    street: () => streetOnSign(address.street),
    station: () => address.transit.name,
    ceiling: () => rng.integer(...(kind.ceiling ?? [10, 14])),
    stalls: () => Math.max(8, Math.round((sqft / 1_000) * rng.between(3.4, 5.2))),
    lot: () => Math.max(36, toNearest((sqft / 1_000) * rng.between(5, 9) + rng.between(18, 60), 2)),
    seats: () => toNearest((sqft * 0.5) / 16, 2),
    rooms: () => Math.min(12, Math.max(3, Math.round(sqft / 340))),
    homes: () => toNearest(isDense(fabric) ? rng.between(180, 540) : rng.between(64, 230), 2),
    floors: () => rng.integer(3, 9),
  };
  const groups = kind.features
    .map((group) => group.filter((option) => applies(option, facts)).map(textOf))
    .filter((group) => group.length > 0);
  /* The first group says what the unit is, so it always stays. */
  const dropped = groups.length > 2 && rng.chance(0.45) ? rng.integer(1, groups.length - 1) : -1;
  return groups
    .filter((_, index) => index !== dropped)
    .map((group) => rng.pick(group).replace(/\{(\w+)\}/g, (_, key: string) => String(values[key]())));
}

function generate(
  kind: StorefrontKind,
  area: Neighborhood,
  fabric: Fabric,
  taken: Set<PooledAddress>,
  usedBefore: Set<string>,
  rng: Random,
): Vacancy | null {
  const frontages = frontagesFor(kind, fabric);
  const wanted = rng.weighted(frontages);
  const fallback = frontages.find(([type]) => type !== "corner")?.[0] ?? wanted;
  let frontageType = wanted;
  let address = chooseAddress(area.id, taken, kind, wanted, rng);
  if (!address && wanted !== fallback) {
    frontageType = fallback;
    address = chooseAddress(area.id, taken, kind, fallback, rng);
  }
  if (!address) return null;
  taken.add(address);

  const sizes = kind.sqftIn?.[fabric] ?? kind.sqft;
  const sqft = roundSize(logBetween(rng, sizes));
  const sizeInRange = Math.log(sqft / sizes[0]) / Math.log(sizes[1] / sizes[0]);
  const depth = kind.depth[0] + (kind.depth[1] - kind.depth[0]) * sizeInRange;
  const frontageFt = Math.max(11, Math.round((sqft / depth) * rng.between(0.88, 1.14)));

  const condition = rng.weighted(kind.condition);
  const rent =
    AREA_INPUTS[area.id].rent *
    kind.rent *
    sizeRent(sqft) *
    (FRONTAGE_RENT[frontageType] ?? 1) *
    ROAD_RENT[address.road] *
    CONDITION_RENT[condition] *
    rng.between(0.88, 1.15);
  const askingRentPsf = toNearest(rent, rent < 30 ? 0.5 : 1);
  const additional = 6.5 + askingRentPsf * rng.between(0.18, 0.26) + (kind.extraCosts ?? 0);

  const uses = kind.previousUses.filter((use) => applies(use, { areaId: area.id, fabric, address, sqft })).map(textOf);
  const fresh = uses.filter((use) => !usedBefore.has(use));
  const previousUse = uses.length > 0 ? rng.pick(fresh.length > 0 ? fresh : uses) : undefined;
  if (previousUse) usedBefore.add(previousUse);

  const unit =
    kind.unit && rng.chance(kind.unit.chance)
      ? `${kind.unit.label} ${rng.integer(...kind.unit.numbers)}`
      : undefined;

  return {
    id: vacancyId(label(address), unit),
    address: label(address),
    ...(unit ? { unit } : {}),
    neighborhoodId: area.id,
    lat: address.lat,
    lng: address.lng,
    sqft,
    askingRentPsf,
    additionalRentPsf: Math.round(Math.max(4.5, additional) * 20) / 20,
    frontageType,
    frontageFt,
    condition,
    zoning: zoningFor(chooseZoning(kind, frontageType, fabric, area.id, sqft, rng), rng),
    daysVacant: Math.round(logBetween(rng, kind.daysVacant)),
    nearestTransit: transitOf(address),
    ...(previousUse ? { previousUse } : {}),
    features: describe(kind, { areaId: area.id, fabric, address, sqft, frontageFt, previousUse }, rng),
  };
}

/** `taken` holds the addresses already in use and grows with every storefront. */
export function buildVacancies(neighborhoods: Neighborhood[], taken: Set<PooledAddress>): Vacancy[] {
  const written = WRITTEN_VACANCIES.map((entry): Vacancy => {
    const address = writtenAddress(entry);
    taken.add(address);
    return {
      id: vacancyId(entry.address, entry.details.unit),
      address: entry.address,
      neighborhoodId: entry.areaId,
      lat: address.lat,
      lng: address.lng,
      nearestTransit: transitOf(address),
      ...entry.details,
    };
  });

  const vacancies = [...written];
  const ids = new Set(written.map(({ id }) => id));
  for (const area of neighborhoods) {
    const rng = random(`vacancy:${area.id}`);
    const fabric = fabricOf(area.id);
    const already = written.filter((vacancy) => vacancy.neighborhoodId === area.id).length;
    const count = FEW_VACANCIES.has(area.id)
      ? 1
      : rng.weighted([[1, 0.2], [2, 0.42], [3, 0.28], [4, 0.1]] as const);
    const usedKinds = new Set<StorefrontKindId>();
    const usedBefore = new Set<string>();
    for (let placed = 0; placed < Math.max(1, count - already); placed++) {
      const id = rng.weighted(
        KINDS.filter(([, kind]) => isPossible(kind, area.id)).map(
          ([key, kind]) => [key, (kind.weight[fabric] ?? 0) * (usedKinds.has(key) ? 0.15 : 1)] as const,
        ),
      );
      usedKinds.add(id);
      const vacancy = generate(STOREFRONT_KINDS[id], area, fabric, taken, usedBefore, rng);
      if (!vacancy || ids.has(vacancy.id)) continue;
      ids.add(vacancy.id);
      vacancies.push(vacancy);
    }
  }
  return vacancies;
}
