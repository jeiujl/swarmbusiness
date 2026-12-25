/** Text helpers for imported files, where nothing can be taken for granted. */

/** Lower case, no accents, words apart, American spelling. Two labels that mean the same compare equal. */
export function plainWords(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/([a-z\d])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/neighbour/g, "neighbor")
    .replace(/\bcentre\b/g, "center")
    .replace(/\bmetres\b/g, "meters");
}

/** The same without spaces, so "Sq. Ft.", "sq_ft" and "sqft" are one key. */
export function plainKey(text: string): string {
  return plainWords(text).replace(/ /g, "");
}

const SAFE_ID = /^[a-z0-9]+(?:[-._][a-z0-9]+)*$/i;

/** Names every object already has, such as "constructor", cannot serve as a key. */
const asKey = (id: string) => (id in {} ? `${id}-1` : id);

/** "St. Clair & Oakwood" → "st-clair-and-oakwood". Empty when no letter or digit is left. */
export function slug(text: string): string {
  return asKey(plainWords(text).replace(/ /g, "-"));
}

/** An id that can go into a link. One that already can is kept as it is written. */
export function toId(text: string): string {
  return SAFE_ID.test(text) ? asKey(text) : slug(text);
}

/* Control characters, and marks that change the direction of the text around them. */
const HIDDEN = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffc]/g;

export interface CleanText {
  text: string;
  /** Something other than plain spacing was taken out. */
  stripped: boolean;
  /** The text was longer than the limit and has been cut. */
  cut: boolean;
}

/** One tidy line: no hidden characters, single spaces, at most `maxLength` characters. */
export function cleanText(raw: string, maxLength: number): CleanText {
  const visible = raw.replace(HIDDEN, "");
  const line = visible.normalize("NFC").replace(/\s+/g, " ").trim();
  /* Spread by code point, so an emoji at the limit is not cut in half. */
  const letters = line.length > maxLength ? [...line] : null;
  const cut = letters !== null && letters.length > maxLength;
  return {
    text: cut ? letters.slice(0, maxLength).join("").trimEnd() : line,
    stripped: visible.length !== raw.length,
    cut,
  };
}

const FORMULA_START = /^'*\s*[=+\-@\t\r]/;

/**
 * `toCsv` puts an apostrophe before text that a spreadsheet would run as a formula. Text that
 * already starts that way gets one more here, so `unguard` can always take exactly one away.
 */
export function guardApostrophe(text: string): string {
  return text.startsWith("'") && FORMULA_START.test(text) ? `'${text}` : text;
}

export function unguard(text: string): string {
  return text.startsWith("'") && FORMULA_START.test(text) ? text.slice(1) : text;
}
