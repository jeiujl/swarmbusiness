import type { TextRow } from "@/lib/engine/rows";
import { unitOf } from "@/lib/engine/units";
import { meaningsOf } from "@/lib/engine/words";
import type { Span } from "@/lib/types";

/** Finds street addresses and towns, so that "1450 Kilburn Ave" is never 1450 of something. */

const WHOLE_WORDS = "street|avenue|road|boulevard|drive|lane|court|highway|parkway|circle|trail|pike|terrace|spur|crossing|crescent|turnpike|plaza|commons|expressway|esplanade";
const SHORT_WORDS = "st|ave?|rd|blvd|dr|ln|ct|hwy|pkwy|pl|cir|trl";
const STREET = new RegExp(
  String.raw`\b\d{1,5} (?:[nsew]\.? |north |south |east |west )?((?:(?:[a-z][a-z.']{0,20}|\d{1,3}(?:st|nd|rd|th)) ){1,4}?)(?:(${WHOLE_WORDS})|(?:${SHORT_WORDS}))\b\.?(?:,? (?:suite|ste|unit|bldg|building|floor|fl|#) ?[a-z\d-]{1,6})?`,
  "g",
);
const TOWN = /\b[a-z][a-z .'-]{1,30},? (?:al|ar|az|ca|co|ct|fl|ga|ia|id|il|in|ks|ky|la|ma|md|me|mi|mn|mo|ms|mt|nc|nd|ne|nh|nj|nm|nv|ny|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|va|vt|wa|wi|wv|wy)\.? \d{5}(?:-\d{4})?\b/g;

/** "500 ft 12 thhn rd" ends in red wire, not in a road. */
const isTradeWord = (word: string) => /\d/.test(word) || unitOf(word) !== null || meaningsOf(word) !== null;

/** `isPart` tells "4 ECRG RD M6", which is a sign, from "4 Elm Rd". */
export function placesIn(row: TextRow, isPart: (span: Span) => boolean = () => false): Span[] {
  const found: Span[] = [];
  for (const match of row.text.matchAll(STREET)) {
    if (!match[2] && match[1].trim().split(" ").some(isTradeWord)) continue;
    // "3 identical drive panels" are panels.
    const next = /^ ([a-z]{3,})/.exec(row.text.slice(match.index + match[0].length))?.[1];
    if (match[2] === "drive" && next && isTradeWord(next)) continue;
    if (isPart({ start: row.start + match.index, end: row.start + match.index + match[0].length })) continue;
    found.push({ start: row.start + match.index, end: row.start + match.index + match[0].length });
  }
  for (const match of row.text.matchAll(TOWN)) {
    found.push({ start: row.start + match.index, end: row.start + match.index + match[0].length });
  }
  return found;
}
