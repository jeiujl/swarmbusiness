import { TRADES, type GuestProfile } from "./types";

/** Inputs stop here. Anything longer is cut, so a name always fits the plate at the top of the screen. */
export const GUEST_LIMITS = {
  name: 48,
  city: 32,
  ownerName: 24,
  area: 32,
  areas: 12,
} as const;

export interface Region {
  code: string;
  name: string;
}

export const PROVINCES: readonly Region[] = regions(
  "AB Alberta, BC British Columbia, MB Manitoba, NB New Brunswick, NL Newfoundland and Labrador, " +
    "NS Nova Scotia, NT Northwest Territories, NU Nunavut, ON Ontario, PE Prince Edward Island, " +
    "QC Quebec, SK Saskatchewan, YT Yukon",
);

export const STATES: readonly Region[] = regions(
  "AL Alabama, AK Alaska, AZ Arizona, AR Arkansas, CA California, CO Colorado, CT Connecticut, " +
    "DE Delaware, DC District of Columbia, FL Florida, GA Georgia, HI Hawaii, ID Idaho, IL Illinois, " +
    "IN Indiana, IA Iowa, KS Kansas, KY Kentucky, LA Louisiana, ME Maine, MD Maryland, " +
    "MA Massachusetts, MI Michigan, MN Minnesota, MS Mississippi, MO Missouri, MT Montana, " +
    "NE Nebraska, NV Nevada, NH New Hampshire, NJ New Jersey, NM New Mexico, NY New York, " +
    "NC North Carolina, ND North Dakota, OH Ohio, OK Oklahoma, OR Oregon, PA Pennsylvania, " +
    "RI Rhode Island, SC South Carolina, SD South Dakota, TN Tennessee, TX Texas, UT Utah, " +
    "VT Vermont, VA Virginia, WA Washington, WV West Virginia, WI Wisconsin, WY Wyoming",
);

function regions(list: string): Region[] {
  return list.split(", ").map((entry) => ({ code: entry.slice(0, 2), name: entry.slice(3) }));
}

/** Never handed out as an area code, so a number in it cannot be anybody's. */
const NO_AREA_CODE = "555";

/** Every town has these. They stand in until a rep types real neighbourhoods. */
const ANY_TOWN: readonly string[] = [
  "Downtown",
  "North End",
  "East End",
  "South End",
  "West End",
  "Midtown",
  "Old Town",
  "Riverside",
  "Hillcrest",
  "Parkside",
];

/** Towns that are nowhere in particular. */
const FAR_TOWNS = ["Fairhaven", "Millbrook", "Easton"] as const;

/* ------------------------------------------------------------------ */
/* Reading a profile                                                   */
/* ------------------------------------------------------------------ */

/**
 * Tidies what was typed, stored or put in a link. Null when it is not enough to go on: a shop needs a
 * name, a trade, a city and a province or state. Never throws.
 */
export function cleanGuest(value: unknown): GuestProfile | null {
  if (typeof value !== "object" || value === null) return null;
  const given = value as Partial<Record<keyof GuestProfile, unknown>>;

  const name = line(given.name, GUEST_LIMITS.name);
  const city = line(given.city, GUEST_LIMITS.city);
  const trade = TRADES.find((known) => known === given.trade);
  const code = line(given.region, 2).toUpperCase();
  const region = [...PROVINCES, ...STATES].find((known) => known.code === code);
  if (!name || !city || !trade || !region) return null;

  const areas = Array.isArray(given.areas) ? unique(given.areas.map(asArea)) : [];
  const served = areas.slice(0, GUEST_LIMITS.areas);
  const isServed = (town: string) => served.some((area) => same(area, town));
  const far = [asArea(given.outside), ...FAR_TOWNS].find((town) => town && !isServed(town));

  return {
    name,
    trade,
    city,
    region: region.code,
    areaCode: /^[2-9]\d\d$/.test(line(given.areaCode, 3)) ? line(given.areaCode, 3) : NO_AREA_CODE,
    ownerName: line(given.ownerName, GUEST_LIMITS.ownerName),
    areas: served,
    outside: far ?? FAR_TOWNS[0],
  };
}

/** Where a guest shop drives to. Never empty. */
export function guestAreas({ areas, outside }: GuestProfile): string[] {
  return areas.length > 0 ? [...areas] : ANY_TOWN.filter((area) => !same(area, outside));
}

const asArea = (value: unknown) => line(value, GUEST_LIMITS.area);
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
const unique = (list: readonly string[]) =>
  list.filter((entry, at) => entry && list.findIndex((other) => same(other, entry)) === at);

/** One line of ordinary text, or nothing at all. */
function line(value: unknown, most: number): string {
  if (typeof value !== "string") return "";
  const text = value.replace(/[\p{C}\s]+/gu, " ").trim();
  if (!/[\p{L}\p{N}]/u.test(text)) return "";
  // By character, so an accent or an emoji is never cut in half.
  return [...text].slice(0, most).join("").trim();
}

/* ------------------------------------------------------------------ */
/* What people call it                                                 */
/* ------------------------------------------------------------------ */

const TRADE_WORD =
  /^(?:&|and|plumbing|plumbers?|drains?|sewer|heating|cooling|hvac|conditioning|refrigeration|mechanical|roofing|roofers?|exteriors?|electric|electrical|electricians?|restoration|services?|contracting|contractors?|co|company|corp|inc|ltd|limited|llc)[.,]?$/i;

/** "Kowalczyk Plumbing & Heating Ltd." is Kowalczyk in a sentence. */
export function shortNameOf(name: string): string {
  const words = name.split(" ");
  while (words.length > 1 && TRADE_WORD.test(words.at(-1) ?? "")) words.pop();
  const [first = ""] = words;
  if (words.length === 1 && TRADE_WORD.test(first)) return name;
  return words.join(" ").replace(/,$/, "");
}

/** Two letters for the front of its job numbers, never the ones another shop on screen uses. */
export function codeFor(name: string, taken: readonly string[] = []): string {
  const plain = shortNameOf(name)
    .normalize("NFD")
    .toUpperCase()
    .replace(/[^A-Z ]/g, "");
  const words = plain.split(" ").filter((word) => word && word !== "AND" && word !== "THE");
  const letters = words.join("");
  const [first = "J"] = letters;
  const seconds = [words[1]?.[0], ...letters.slice(1), ..."BCDFGHKLMNPQRSTVWXZ"];
  const codes = seconds.flatMap((second) => (second ? [`${first}${second}`] : []));
  return codes.find((code) => !taken.includes(code)) ?? "JB";
}

/* ------------------------------------------------------------------ */
/* In a link                                                           */
/* ------------------------------------------------------------------ */

/** Far more than a full profile needs. */
const LONGEST_LINK = 4000;

/** Goes after the # of an address, which browsers keep to themselves and never send to a server. */
export function packGuest(profile: GuestProfile): string {
  const bytes = new TextEncoder().encode(JSON.stringify(profile));
  const text = btoa(Array.from(bytes, (byte) => String.fromCharCode(byte)).join(""));
  return text.replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "");
}

/** Null for anything that `packGuest` did not write. */
export function unpackGuest(packed: string): GuestProfile | null {
  if (packed.length > LONGEST_LINK) return null;
  try {
    const text = atob(packed.replaceAll("-", "+").replaceAll("_", "/"));
    const bytes = Uint8Array.from(text, (letter) => letter.charCodeAt(0));
    return cleanGuest(JSON.parse(new TextDecoder().decode(bytes)));
  } catch {
    return null;
  }
}
