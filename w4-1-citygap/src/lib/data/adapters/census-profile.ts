import Papa from "papaparse";
import type { Cells } from "../schema";
import { FeedError, SkipLog, type FeedAdapter } from "./types";

/** A postal area, such as M6P. The census does not give a position, so the caller brings it. */
export interface CensusArea {
  /** The first three characters of a postal code. */
  fsa: string;
  name: string;
  lat: number;
  lng: number;
  /** Not published for postal areas. */
  areaSqKm?: number;
}

export interface CensusQuery {
  areas: CensusArea[];
}

/** Characteristic numbers of the 2021 Census Profile code list. */
const PEOPLE = 1;
const HOUSEHOLDS = 5;
const HOUSEHOLD_SIZE = 56;
const MEDIAN_INCOME = 229;
const HOUSEHOLDS_BY_SIZE = { total: 50, onePerson: 51 };
const HOUSEHOLDS_BY_TENURE = { total: 1400, renters: 1402 };
/** Five-year age groups, added up to the five groups CityGap uses. */
const AGE_GROUPS: Readonly<Record<string, readonly number[]>> = {
  age_under_15: [9],
  age_15_to_24: [14, 15],
  age_25_to_44: [16, 17, 18, 19],
  age_45_to_64: [20, 21, 22, 23],
  age_65_plus: [24],
};

const CHARACTERISTICS = [
  PEOPLE,
  HOUSEHOLDS,
  ...Object.values(AGE_GROUPS).flat(),
  ...Object.values(HOUSEHOLDS_BY_SIZE),
  HOUSEHOLD_SIZE,
  MEDIAN_INCOME,
  ...Object.values(HOUSEHOLDS_BY_TENURE),
];

/** Geographic id: census year, level "forward sortation area", then the postal area itself. */
const areaId = (fsa: string) => `2021A0011${fsa.trim().toUpperCase()}`;

const share = (part: number | undefined, total: number | undefined): number | undefined =>
  part === undefined || !total ? undefined : Number((part / total).toFixed(3));

export const censusProfile: FeedAdapter<CensusQuery> = {
  id: "census-profile",
  label: "2021 Census Profile",
  publisher: "Statistics Canada",
  table: "neighborhoods",
  gives: "People, households, median income, ages, household size, renters and one-person households for any postal area in Canada.",
  lacks: "Positions, land area, daytime workers, a transit score and expected growth.",
  licence: {
    name: "Statistics Canada Open Licence",
    url: "https://www.statcan.gc.ca/en/reference/licence",
    attribution: "Source: Statistics Canada, 2021 Census of Population, Census Profile.",
  },
  documentation: "https://www12.statcan.gc.ca/wds-sdw/2021profile-profil2021-eng.cfm",
  tested: "The request was sent once and answered. The mapping is tested on that recorded answer.",
  example: {
    areas: [
      { fsa: "M6P", name: "High Park North and The Junction", lat: 43.661, lng: -79.464 },
      { fsa: "M6J", name: "Trinity Bellwoods and Little Portugal", lat: 43.6478, lng: -79.4197 },
    ],
  },

  buildRequest: ({ areas }) => {
    const ids = areas.map(({ fsa }) => areaId(fsa)).join("+");
    /* Frequency, area, gender, characteristic, statistic. The two 1s mean everyone, and counts. */
    const key = `A5.${ids}.1.${CHARACTERISTICS.join("+")}.1`;
    return {
      method: "GET",
      url: `https://api.statcan.gc.ca/census-recensement/profile/sdmx/rest/data/STC_CP,DF_FSA/${key}?format=csv&detail=dataonly`,
      headers: { Accept: "application/vnd.sdmx.data+csv" },
      answer: "text",
    };
  },

  map: (answer, { areas }) => {
    const { data, meta } = Papa.parse<Record<string, string>>(String(answer).trim(), { header: true });
    if (!["REF_AREA", "CHARACTERISTIC", "OBS_VALUE"].every((name) => meta.fields?.includes(name))) {
      throw new FeedError("Statistics Canada did not answer with a census table.");
    }
    const figures = new Map<string, number>();
    for (const { REF_AREA, CHARACTERISTIC, OBS_VALUE } of data) {
      /* An empty value was withheld to protect privacy, which is not the same as zero. */
      if (OBS_VALUE !== "") figures.set(`${REF_AREA}/${CHARACTERISTIC}`, Number(OBS_VALUE));
    }

    const rows: Cells[] = [];
    const skipped = new SkipLog();
    for (const { fsa, name, lat, lng, areaSqKm } of areas) {
      const figure = (characteristic: number) => figures.get(`${areaId(fsa)}/${characteristic}`);
      if (figure(PEOPLE) === undefined || figure(MEDIAN_INCOME) === undefined) {
        skipped.add("The census has no population or income for the postal area");
        continue;
      }
      rows.push({
        id: fsa.trim().toLowerCase(),
        name,
        lat,
        lng,
        area_sq_km: areaSqKm,
        population: figure(PEOPLE),
        households: figure(HOUSEHOLDS),
        median_household_income: figure(MEDIAN_INCOME),
        ...Object.fromEntries(
          Object.entries(AGE_GROUPS).map(([key, groups]) => [
            key,
            groups.reduce((sum, group) => sum + (figure(group) ?? 0), 0),
          ]),
        ),
        household_size: figure(HOUSEHOLD_SIZE),
        one_person_share: share(figure(HOUSEHOLDS_BY_SIZE.onePerson), figure(HOUSEHOLDS_BY_SIZE.total)),
        renter_share: share(figure(HOUSEHOLDS_BY_TENURE.renters), figure(HOUSEHOLDS_BY_TENURE.total)),
      });
    }
    return { rows, skipped: skipped.list() };
  },
};
