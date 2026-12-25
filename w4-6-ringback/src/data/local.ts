import { PROVINCES } from "@/lib/guest";

/*
 * The demo shops talk the way people do in Toronto, Calgary and Vancouver. When a prospect's shop
 * borrows their calls, this file puts the same things the way they are said where the prospect works.
 *
 * Temperatures are written {14C} in the scripts and the history, and never as a bare number.
 */

/** Goes through every string in a value. `field` is the name of the property it sits in. */
export type Rewrite = (text: string, field: string) => string;

export function rewrite<Value>(value: Value, change: Rewrite, field = ""): Value {
  if (typeof value === "string") return change(value, field) as Value;
  if (typeof value !== "object" || value === null) return value;
  if (Array.isArray(value)) return value.map((entry) => rewrite(entry, change, field)) as Value;
  return Object.fromEntries(
    Object.entries(value).map(([key, child]) => [key, rewrite(child, change, key)]),
  ) as Value;
}

const TEMPERATURE = /\{(-?\d+)C\}/g;

/** The demo shops are all in Canada. */
export const inCelsius: Rewrite = (text) => text.replace(TEMPERATURE, "$1");

const inFahrenheit = (text: string) =>
  text.replace(TEMPERATURE, (_, celsius: string) => String(Math.round(Number(celsius) * 1.8 + 32)));

interface LocalWord {
  said: string;
  /** Where people say it. Two letters each. */
  where: readonly string[];
  elsewhere: string;
}

const CANADA = PROVINCES.map(({ code }) => code);

const LOCAL_WORDS: readonly LocalWord[] = [
  { said: "strata council", where: ["BC"], elsewhere: "condo board" },
  { said: "strata", where: ["BC"], elsewhere: "condo" },
  { said: "council", where: ["BC"], elsewhere: "board" },
  { said: "subjects come off", where: ["BC"], elsewhere: "conditions come off" },
  { said: "WorkSafeBC", where: ["BC"], elsewhere: "workers’ comp" },
  { said: "WSIB", where: ["ON"], elsewhere: "workers’ comp" },
  { said: "HST", where: ["ON", "NB", "NL", "NS", "PE"], elsewhere: "tax" },
  { said: "hydro", where: ["BC", "MB", "ON", "QC"], elsewhere: "power company" },
  { said: "garburator", where: CANADA, elsewhere: "garbage disposal" },
  { said: "reno", where: CANADA, elsewhere: "remodel" },
  { said: "renovation", where: CANADA, elsewhere: "remodel" },
  { said: "co-op", where: CANADA, elsewhere: "apprentice" },
  { said: "cres", where: CANADA, elsewhere: "cir" },
  ...spelledInCanada(
    "storey story, storeys stories, neighbour neighbor, neighbours neighbors, colour color, " +
      "colours colors, labour labor, grey gray, centre center, cheque check, cheques checks, " +
      "mould mold, mouldy moldy, odour odor, licence license, metre meter, metres meters, " +
      "litre liter, litres liters, plough plow, favour favor, favourite favorite",
  ),
];

function spelledInCanada(pairs: string): LocalWord[] {
  return pairs.split(", ").map((pair) => {
    const [said = "", elsewhere = ""] = pair.split(" ");
    return { said, where: CANADA, elsewhere };
  });
}

/** Alberta's cities are cut into quarters, and an address there ends in one. */
const QUARTER = / (?:NW|NE|SW|SE)(?!\p{L})/giu;

/** What a text from one of the demo shops would say in another province or state. */
export function spokenIn(region: string): (text: string) => string {
  const foreign = new Map(
    LOCAL_WORDS.filter(({ where }) => !where.includes(region)).map(({ said, elsewhere }) => [
      said.toLowerCase(),
      elsewhere,
    ]),
  );
  // Longest first, or "strata" would be found inside "strata council".
  const words = [...foreign.keys()].sort((a, b) => b.length - a.length).join("|");
  const mention = new RegExp(`(?<!\\p{L})(${words})(?!\\p{L})`, "giu");
  const isCanadian = CANADA.includes(region);

  return (text) => {
    const local = (region === "AB" ? text : text.replace(QUARTER, "")).replace(mention, (said) => {
      const word = foreign.get(said.toLowerCase()) ?? said;
      const isName = /^\p{Lu}.*\p{Lu}/u.test(said);
      const [first = ""] = said;
      return first === first.toUpperCase() && !isName
        ? word.charAt(0).toUpperCase() + word.slice(1)
        : word;
    });
    return isCanadian ? inCelsius(local, "") : inFahrenheit(local);
  };
}
