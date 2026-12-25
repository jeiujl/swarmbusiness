import type { PooledAddress } from "../inputs";

const TYPES: Record<string, string> = {
  Ave: "Avenue", Blvd: "Boulevard", Cres: "Crescent", Crcl: "Circle", Crct: "Circuit", Crt: "Court", Dr: "Drive",
  Grv: "Grove", Gt: "Gate", Pkwy: "Parkway", Pl: "Place", Rd: "Road", Sq: "Square", St: "Street", Ter: "Terrace",
  Trl: "Trail", Way: "Way",
};
const DIRECTIONS: Record<string, string> = { N: "North", E: "East", S: "South", W: "West" };

/** Shops drop "Street" and "Avenue" from a sign, but "Kingston Road" would lose its name. */
const DROPPED = new Set(["Street", "Avenue"]);

/** Streets that only read as streets in full. "Church Cleaners" and "Pharmacy Sushi" would puzzle anyone. */
const KEPT_IN_FULL = new Set([
  "Avenue", "Bay", "Canadian", "Church", "College", "Corporate", "East", "Elder", "Front", "Grand", "Hill", "Industry",
  "Island", "Little", "Main", "Major", "Market", "Military", "Mill", "Mobile", "Page", "Park", "Parliament", "Pharmacy",
  "Post", "Pottery", "Progress", "River", "Singer", "Transit", "University", "Eighth", "First", "Fourth", "Seventh",
  "Sixth", "Third", "Thirtieth",
]);

function parseStreet(street: string) {
  const words = street.replace(/^The /, "").split(" ");
  const direction = words.length > 1 ? DIRECTIONS[words[words.length - 1]] : undefined;
  if (direction) words.pop();
  const type = words.length > 1 ? TYPES[words[words.length - 1]] : undefined;
  if (type) words.pop();
  return { base: words.join(" ").replace(/^St /, "St. "), type, direction };
}

/** "Dundas St W" becomes "Dundas West", "Pape Ave" becomes "Pape", "Weston Rd" stays "Weston Road". */
export function streetOnSign(street: string): string {
  const { base, type, direction } = parseStreet(street);
  if (KEPT_IN_FULL.has(base)) return streetInFull(street);
  const name = !type || DROPPED.has(type) ? base : `${base} ${type}`;
  /* "Queens Quay West" and "Lake Shore West" read well, "Lawrence Avenue West" does not. */
  if (direction) return `${type && !DROPPED.has(type) ? base : name} ${direction}`;
  return name;
}

/** "Pape Ave" becomes "Pape Avenue". */
export function streetInFull(street: string): string {
  const { base, type, direction } = parseStreet(street);
  return [base, type, direction].filter(Boolean).join(" ");
}

/** Business improvement areas whose name works on a sign. The others name a district or a slogan. */
const BUSINESS_AREAS: Record<string, string> = {
  "Baby Point Gates": "Baby Point",
  "Bloor-Yorkville": "Bloor-Yorkville",
  "Bloorcourt Village": "Bloorcourt",
  "Bloordale Village": "Bloordale",
  Cabbagetown: "Cabbagetown",
  "Corso Italia": "Corso Italia",
  "Danforth Village": "Danforth Village",
  "Eglinton Hill": "Eglinton Hill",
  "Emery Village": "Emery Village",
  "Forest Hill Village": "Forest Hill Village",
  "Hillcrest Village": "Hillcrest Village",
  "Kensington Market": "Kensington Market",
  "Lakeshore Village": "Lakeshore Village",
  "Mirvish Village": "Mirvish Village",
  "Mount Pleasant Village": "Mount Pleasant",
  "Oakwood Village": "Oakwood Village",
  "Pape Village": "Pape Village",
  "Regal Heights Village": "Regal Heights",
  "Riverside District": "Riverside",
  "Sheppard East Village": "Sheppard East Village",
  "St. Clair Gardens": "St. Clair Gardens",
  "The Eglinton Way": "Eglinton Way",
  "Trinity-Bellwoods": "Trinity-Bellwoods",
  "Upper Village": "Upper Village",
  "Village of Islington": "Islington Village",
  "Weston Village": "Weston Village",
  "Wexford Heights": "Wexford Heights",
  "Wilson Village": "Wilson Village",
  "Wychwood Heights": "Wychwood Heights",
};

export const businessAreaOnSign = (district: string): string | null => BUSINESS_AREAS[district] ?? null;

/** Drops "West" from "Dundas St West", but not "East" from "East Liberty St". */
const AFTER_STREET_TYPE = /\b(St|Ave|Rd|Blvd|Dr|Cres|Pkwy|Trl|Quay) (?:North|South|East|West)\b/g;

/** The corner people would use to give directions, such as "Dundas and Pacific". */
export function crossing(address: PooledAddress): string | null {
  const stop = address.transit.name.replace(AFTER_STREET_TYPE, "$1");
  const match = /^(.+) and (.+)$/.exec(stop);
  if (!match || address.transit.distanceM > 140) return null;
  const [first, second] = [parseStreet(match[1]), parseStreet(match[2])];
  const own = parseStreet(address.street).base;
  if (first.base !== own && second.base !== own) return null;
  if (first.base === second.base || /\b(Loop|Station)\b/.test(match[0])) return null;
  const pair = `${first.base} and ${second.base}`;
  return pair.length <= 24 ? pair : null;
}

const UNITS = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve",
  "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const pairInWords = (n: number) => (n < 20 ? UNITS[n] : [TENS[Math.floor(n / 10)], UNITS[n % 10]].filter(Boolean).join(" "));

/** Street numbers as people say them: 612 is "Six Twelve", 1204 is "Twelve Oh Four". */
export function numberInWords(value: number): string | null {
  if (value < 20 || value > 9_999 || value % 100 === 0) return null;
  const tail = value % 100;
  const spokenTail = tail < 10 ? `Oh ${UNITS[tail]}` : pairInWords(tail);
  return value < 100 ? pairInWords(value) : `${pairInWords(Math.floor(value / 100))} ${spokenTail}`;
}
