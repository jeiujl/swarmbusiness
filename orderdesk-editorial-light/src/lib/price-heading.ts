/**
 * What a heading in a vendor's file says about the age of its prices. A file
 * that announces new prices often shows the old ones beside them, and only the
 * headings tell which is which.
 */

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH =
  "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\.?";
const monthOf = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;

const pad = (part: number) => String(part).padStart(2, "0");

function dayOf(year: string, month: number, day: number): string | null {
  const full = Number(year.length === 2 ? `20${year}` : year);
  const real = month >= 1 && month <= 12 && day >= 1 && day <= new Date(full, month, 0).getDate();
  return real ? `${full}-${pad(month)}-${pad(day)}` : null;
}

/** The ways a date is written, the most telling first. Those that name no day start with the first one. */
const DATES: { form: RegExp; read: (parts: string[]) => [year: string, month: number, day?: number] }[] = [
  { form: /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/, read: ([y, m, d]) => [y, Number(m), Number(d)] },
  {
    // Month first, unless that cannot be.
    form: /\b(\d{1,2})[/.-](\d{1,2})[/.-](20\d{2}|\d{2})\b/,
    read: ([a, b, y]) => (Number(a) > 12 ? [y, Number(b), Number(a)] : [y, Number(a), Number(b)]),
  },
  { form: new RegExp(`\\b${MONTH}\\s*(\\d{1,2})(?:st|nd|rd|th)?,?\\s+(20\\d{2}|\\d{2})\\b`, "i"), read: ([m, d, y]) => [y, monthOf(m), Number(d)] },
  { form: new RegExp(`\\b(\\d{1,2})[\\s-]*${MONTH}[\\s-]*(20\\d{2}|\\d{2})\\b`, "i"), read: ([d, m, y]) => [y, monthOf(m), Number(d)] },
  { form: new RegExp(`\\b${MONTH}[\\s'-]*(20\\d{2}|\\d{2})\\b`, "i"), read: ([m, y]) => [y, monthOf(m)] },
  { form: /\bq([1-4])[\s'-]*(20\d{2}|\d{2})\b/i, read: ([q, y]) => [y, Number(q) * 3 - 2] },
  { form: /\b(20\d{2})[\s-]*q([1-4])\b/i, read: ([y, q]) => [y, Number(q) * 3 - 2] },
  { form: /\b(\d{1,2})\/(20\d{2}|[23]\d)\b/, read: ([m, y]) => [y, Number(m)] },
  { form: /\b(20\d{2})\b/, read: ([y]) => [y, 1] },
];

/** The first date in a text, whether it names the day, and the text without it. */
function dateIn(text: string): { from: string; exact: boolean; rest: string } | null {
  for (const { form, read } of DATES) {
    const found = form.exec(text);
    if (!found) continue;
    const [year, month, day] = read(found.slice(1));
    const from = dayOf(year, month, day ?? 1);
    if (from) return { from, exact: day !== undefined, rest: text.replace(found[0], " ") };
  }
  return null;
}

/** "2/1/27" and "Feb 1, 2027" as 2027-02-01. Null when the text names no day. */
export function dayIn(text: string): string | null {
  const date = dateIn(text);
  return date?.exact ? date.from : null;
}

/** A heading in lower case, words and figures only. NewCost is two words. */
export const headingWords = (text: string): string =>
  text
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/#/g, " number ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const NEW = ["new", "proposed", "future", "revised", "updated", "upcoming", "next"];
/** Whatever stands beside it has replaced it. */
const GONE = ["old", "prior", "previous", "prev", "last", "former", "expired", "expiring", "until", "thru", "through"];
/** Only old when there is a new one. */
const TODAY = ["current", "curr", "present", "existing", "now", "today", "todays"];
/** From some day on. */
const EFFECT = ["eff", "effective", "starting", "beginning", "valid"];
const LINKS = ["as", "of", "on", "from", "date"];

/** How recent a price is by its heading, the oldest first. */
const AGES = ["gone", "today", "plain", "dated", "new"] as const;

export interface PriceHeading {
  /** The heading without its age: "New Net eff 2/1/27" is "net". */
  name: string;
  /** How far along AGES it is. */
  age: number;
  /** The day it names, or the first one of its month or year. Null without a date. */
  from: string | null;
  /** It says that something starts to hold. */
  effect: boolean;
}

const [, TODAYS, , DATED] = AGES.keys();

export function readHeading(text: string): PriceHeading {
  const date = dateIn(text);
  const words = headingWords(date?.rest ?? text).split(" ").filter(Boolean);
  const says = (known: string[]) => words.some((word) => known.includes(word));
  const effect = says(EFFECT);
  const age = says(NEW) ? "new" : says(GONE) ? "gone" : says(TODAY) ? "today" : effect || date ? "dated" : "plain";
  const aside = [...NEW, ...GONE, ...TODAY, ...EFFECT, ...LINKS];
  return {
    name: words.filter((word) => !aside.includes(word) && !/^\d+$/.test(word)).join(" "),
    age: AGES.indexOf(age),
    from: date?.from ?? null,
    effect,
  };
}

/** Does the first of two price columns replace the second? */
export function replaces(one: PriceHeading, other: PriceHeading): boolean {
  // A new price replaces today's, and anything replaces an old one, whatever either is called.
  if (one.age >= DATED && other.age <= TODAYS) return true;
  if (other.age < TODAYS && one.age >= TODAYS) return true;
  if (one.name !== other.name) return false;
  if (one.age >= DATED && other.age >= DATED && one.from && other.from && one.from !== other.from) return one.from > other.from;
  return one.age === other.age ? (one.from ?? "") > (other.from ?? "") : one.age > other.age;
}
