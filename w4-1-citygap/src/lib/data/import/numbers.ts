/** Numbers as people type them in spreadsheets: "$1,250.50", "85k", "36%", "(120)", "1 250,5". */

export type NumberReading =
  | { kind: "number"; value: number; percent: boolean }
  | { kind: "range" }
  | { kind: "monthly" }
  | { kind: "text" };

const UNIT_WORDS = new Set(
  "sq sqft ft feet foot sf psf m km km2 m2 ft2 meters metres meter metre square per a an yr year years annum annually net cad cdn dollars dollar days day people persons residents households riders daily deg degrees approx pa".split(" "),
);

const NUMBER = /^([+-]?)\s*(?:ca\$|c\$|us\$|cad|cdn|\$)?\s*([+-]?)\s*(\d[\d ,.']*|[.,]\d+)(e[+-]?\d{1,3})?(.*)$/i;

const DATE = /^\d{4}-\d{1,2}-\d{1,2}/;
const TEXT: NumberReading = { kind: "text" };

/**
 * `decimalComma` is set for files that separate their columns with semicolons and show no decimal
 * point, which is what a French-Canadian Excel writes. There "1,250" means one and a quarter.
 */
export function readNumber(raw: string, decimalComma = false): NumberReading {
  const text = raw
    .replace(/[\s\u00a0\u2007\u2009\u202f]+/g, " ")
    .replace(/[\u2010-\u2015\u2212]/g, "-")
    .replace(/[\u2018\u2019\u02bc]/g, "'")
    .replace(/²/g, "2")
    .trim();
  const inParentheses = /^\((.*)\)$/.exec(text);
  const match = NUMBER.exec(inParentheses ? inParentheses[1] : text);
  if (!match || DATE.test(text)) return TEXT;
  const [, signBefore, signAfter, digits, exponent = "", rest] = match;
  if (signBefore && signAfter) return TEXT;

  const plain = plainDigits(digits.trim().replace(/[ ,.']+$/, ""), decimalComma);
  if (plain === null) return TEXT;
  const tail = rest.trim().toLowerCase();
  if (/^(-|to\b|–)\s*\$?\s*\d/.test(tail)) return { kind: "range" };
  if (/\b(month|months|monthly|mo)\b/.test(tail)) return { kind: "monthly" };
  const thousands = /^k\b/.test(tail);
  const words = (thousands ? tail.slice(1) : tail).split(/[^a-z0-9%]+/).filter(Boolean);
  const percent = words.includes("%") || words.includes("percent");
  if (words.some((word) => word !== "%" && word !== "percent" && !UNIT_WORDS.has(word))) return TEXT;

  const size = Number(plain + exponent) * (thousands ? 1000 : 1);
  if (!Number.isFinite(size)) return TEXT;
  const negative = Boolean(inParentheses) || signBefore === "-" || signAfter === "-";
  return { kind: "number", value: negative && size !== 0 ? -size : size, percent };
}

/** Digits with one decimal point and no grouping, or null when the grouping makes no sense. */
function plainDigits(digits: string, decimalComma: boolean): string | null {
  const compact = digits.replace(/(\d)[ '](?=\d{3}(?!\d))/g, "$1");
  if (/[ ']/.test(compact)) return null;
  const commas = compact.split(",").length - 1;
  const points = compact.split(".").length - 1;
  if (commas > 0 && points > 0) {
    const decimal = compact.lastIndexOf(",") > compact.lastIndexOf(".") ? "," : ".";
    const grouping = decimal === "," ? "." : ",";
    return ungroup(compact, grouping, decimal);
  }
  if (points > 1) return ungroup(compact, ".", ",");
  if (commas > 1) return ungroup(compact, ",", ".");
  if (commas === 1) {
    const isGrouping = !decimalComma && /^\d{1,3},\d{3}$/.test(compact);
    return compact.replace(",", isGrouping ? "" : ".");
  }
  return compact;
}

function ungroup(text: string, grouping: string, decimal: string): string | null {
  const [whole, fraction, ...more] = text.split(decimal);
  if (more.length > 0) return null;
  const groups = whole.split(grouping);
  const wellFormed = groups[0].length <= 3 && groups.slice(1).every((group) => group.length === 3);
  return wellFormed ? groups.join("") + (fraction === undefined ? "" : `.${fraction}`) : null;
}
