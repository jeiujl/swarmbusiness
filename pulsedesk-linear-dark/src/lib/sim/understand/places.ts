import { type Rule, findFirst } from "./match";
import { type PlainText, type Span, readText } from "./text";

export interface ServiceArea {
  inside: readonly string[];
  /** Places people mention that are too far away. Left out: distance never rules anybody out. */
  outside?: readonly string[];
  /** ZIP codes that are served. */
  zip?: RegExp;
  /** Streets and highways people go by. They say it is local, but they are not a city. */
  roads?: Readonly<Record<string, Rule>>;
}

export interface Place {
  name: string;
  span: Span;
  isOutside: boolean;
  isRoad?: true;
}

/** Also a first name or an everyday word, so it takes "in Tyler" to be a town. */
const COULD_BE_ANYTHING = new Set(
  `allen anna arlington austin bedford belmont boone brandon carefree celina chandler charleston
  columbia concord cornelius dallas davidson delaware denton dublin fate georgia gilbert glendale
  heath houston hurst jackson keller lancaster largo london melissa mesa mobile monroe murphy newark
  paris peoria phoenix powell princeton prosper savannah sherman surprise temple tyler uptown
  virginia washington wylie york matthews lakewood`.split(/\s+/),
);

const IN = "(?:in|on|near|around|at|from|outside|off|by|to|en|de)(?: (?:the|north|south|east|west|downtown))*";
/** "I was going to someone in Chandler": somebody else's town, not theirs. */
const SOMEONE_ELSES =
  "(?:someone|somebody|girl|guy|lady|attorney|lawyer|brother|sister|cousin|friend|doctor|spa|at a place|another place|flying|moved)";

const plainName = (name: string) => readText(name).plain;

function isMentioned(text: PlainText, name: string) {
  const plain = plainName(name);
  const rules: Rule[] = [`${IN} (${plain})`, `(${plain}) (?:tx|texas|nc|sc|fl|florida|oh|ohio|az|arizona)`];
  if (!COULD_BE_ANYTHING.has(plain)) rules.push(`(${plain})`);
  const found = findFirst(text, rules);
  if (!found || findFirst(text, [`${SOMEONE_ELSES} (?:out |over |back |up |down )?${IN} ${plain}`])) return;
  const from = text.plain.indexOf(plain, text.plain.search(new RegExp(`(?<![^ ])${plain}(?![^ ])`)));
  return text.spanOf(from, from + plain.length);
}

/** Five digits the way a ZIP is written. "19,400" and "$19400" are money. */
function findZip(text: PlainText): Pick<Place, "name" | "span"> | undefined {
  const match = findFirst(text, ["(\\d{5})(?! (?:sq|sqft|sf|square|miles|feet|ft|dollars|a month))"]);
  if (!match) return undefined;
  const written = text.original.slice(match.span.start, match.span.end);
  return /^\d{5}$/.test(written) ? { name: written, span: match.span } : undefined;
}

/**
 * Where the job is, when the message says so. A place that is served wins over one
 * that is not: "moving from Austin to Plano" is a job in Plano.
 */
export function findPlace(
  text: PlainText,
  area: ServiceArea,
  /** The business's own city, which may have been changed for the call. */
  homeCity: string,
): Place | undefined {
  // The longest name is the most exact one: "New Tampa", not "Tampa".
  const local = [homeCity, ...area.inside].filter(Boolean).sort((a, b) => b.length - a.length);
  for (const name of local) {
    const span = isMentioned(text, name);
    if (span) return { name, span, isOutside: false };
  }
  const zip = findZip(text);
  if (zip && area.zip) return { ...zip, isOutside: !area.zip.test(zip.name) };
  for (const [name, rule] of Object.entries(area.roads ?? {})) {
    const road = findFirst(text, [rule]);
    if (road) return { name, span: road.span, isOutside: false, isRoad: true };
  }
  for (const name of area.outside ?? []) {
    const span = isMentioned(text, name);
    if (span) return { name, span, isOutside: true };
  }
  return undefined;
}

/** Large places all over the country, for a business that only works close to home. */
export const FAR_AWAY: readonly string[] = [
  ...`Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii`.split("|"),
  ...`Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan`.split("|"),
  ...`Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico`.split("|"),
  ...`New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island`.split("|"),
  ...`South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia`.split("|"),
  ...`Wisconsin|Wyoming|Atlanta|Austin|Boston|Charlotte|Chicago|Cleveland|Columbus|Dallas|Denver`.split("|"),
  ...`Detroit|El Paso|Houston|Las Vegas|Los Angeles|Memphis|Miami|Nashville|New Orleans|Orlando`.split("|"),
  ...`Philadelphia|Phoenix|San Antonio|San Diego|Seattle|Savannah|Birmingham|Tampa`.split("|"),
];
