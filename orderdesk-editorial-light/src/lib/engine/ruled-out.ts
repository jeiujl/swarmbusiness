import type { CatalogIndex } from "@/lib/engine/book-index";
import type { Token } from "@/lib/engine/tokens";
import { tells } from "@/lib/engine/traits";

/**
 * What they do not want: "not the AFCI kind", "no tamper resistant", "anything
 * but Eaton". It rules items out and never speaks for one.
 */
export interface RuledOut {
  /** Tokens of the whole phrase. */
  from: number;
  to: number;
  /** An item that answers to every word of one of these is none they want. */
  facts: Token[][];
}

const SMALL = new Set("the a an any with of those these that is are be have has all los las el la un una de con sea sean tenga quiero".split(" "));
const KINDS = /^(?:kinds?|types?|styles?|versions?|sorts?|ones?|models?|variety)$/;
/** "2 NO contacts" are normally open, and "no hub" is a coupling. */
const NORMALLY_OPEN = /^(?:contacts?|nc|aux|auxiliary|valves?|poles?|hub)$/;
/** "Non-programmable" says what a thing is, and rules nothing out. */
const SAID_OF_GOODS = /^(?:prog|metallic|insulated|fusible|locking|polarized|corrosive|grounding)$/;

const LEADS = new Set("not no non without sin except minus anything nothing any other w don't dont do instead rather in".split(" "));

/** Where the words that rule out end, or -1. */
function leadAt(tokens: Token[], k: number): number {
  if (!LEADS.has(tokens[k].value)) return -1;
  const value = (i: number) => tokens[k + i]?.value ?? "";
  if (/^(?:anything|nothing|any)$/.test(value(0)) && /^(?:but|except|besides)$/.test(value(1))) return k + 2;
  if (value(0) === "other" && value(1) === "than") return k + 2;
  if (value(0) === "w" && value(1) === "/" && value(2) === "o") return k + 3;
  if (/^(?:instead of|rather than)$/.test(`${value(0)} ${value(1)}`)) return k + 2;
  if (/^in (?:place|lieu) of$/.test(`${value(0)} ${value(1)} ${value(2)}`)) return k + 3;
  if (/^(?:don't|dont)$/.test(value(0)) && /^(?:want|like|use)$/.test(value(1))) return k + 2;
  if (value(0) === "do" && value(1) === "not" && /^(?:want|like|use)$/.test(value(2))) return k + 3;
  const isPhrase = tokens[k].kind === "word" && !tokens[k].means.includes("non");
  return !isPhrase && /^(?:not|no|non|without|sin|except|minus)$/.test(value(0)) ? k + 1 : -1;
}

const REPLACES = /^(?:replac(?:es?|ing)|subs?|substitutes?)$/;
const EQUALS = /^(?:same as|(?:equal|equals|equiv|equivalent|crosses|cross) to)$/;

/** "QO120 to replace BR120", "QO120 (sub for 2 BR120)", "QO120, same as BR120": where the words that say so end, or -1. "A motor to replace 5KCP39" wants one like it. */
function replacesAt(tokens: Token[], k: number): number {
  const at = tokens[k].value === "to" ? k + 1 : k;
  const equals = EQUALS.test(`${tokens[k].value} ${tokens[k + 1]?.value ?? ""}`);
  if (!equals && !REPLACES.test(tokens[at]?.value ?? "")) return -1;
  let end = equals || tokens[at + 1]?.value === "for" ? at + 2 : at + 1;
  while (tokens[end]?.kind === "number" && tokens[end + 1]?.kind === "part") end++;
  for (let i = k - 1; i >= 0; i--) {
    if (tokens[i].kind === "part") return end;
    if (tokens[i].kind === "number" || /^(?:and|\+|&|;|\.)$/.test(tokens[i].value) || (tokens[i].value === "," && i < k - 1)) return -1;
  }
  return -1;
}

type OwnNos = Pick<CatalogIndex, "lacking" | "withNo">;

function ruledOutAt(tokens: Token[], k: number, { lacking, withNo }: OwnNos): RuledOut | null {
  /** "No rinse coil cleaner" is the name of one we carry. */
  const isName = (i: number) => tokens[i]?.value === "no" && withNo.has(tokens[tokens[i + 1]?.value === "-" ? i + 2 : i + 1]?.value ?? "");
  if (isName(k)) return null;
  const replaces = replacesAt(tokens, k);
  const lead = replaces < 0 ? leadAt(tokens, k) : replaces;
  if (lead < 0) return null;
  let start = lead;
  while (SMALL.has(tokens[start]?.value) || (tokens[start]?.value === "-" && (tokens[k].value === "non" || start > lead)) || isName(start)) start++;
  const first = tokens[start];
  // "Everything except the 230s" takes a line back, and says nothing of what the goods are like.
  if (/^(?:except|minus|other|sin)$/.test(tokens[k].value) && /^(?:all|everything|todos?|it|them|these|those|this|that)$/.test(tokens[k - 1]?.value ?? "")) return null;
  if (!first || NORMALLY_OPEN.test(first.value) || (tokens[k].value === "non" && (SAID_OF_GOODS.test(first.value) || [first.value, ...first.means].some((word) => lacking.has(word))))) return null;
  // "Not QO230" and "no QO230 today" leave it out. "I don't want the QO230" cancels a line, and "part no QO230" is its number.
  if (first.kind === "part" && replaces < 0 && !/^(?:not|no|but|than|of)$/.test(tokens[lead - 1].value)) return null;
  // "Wait, no QO230" takes a line back.
  if (tokens[k].value === "no" && tokens.slice(Math.max(0, k - 2), k).some(({ value }) => /^(?:wait|oh|actually|sorry|scratch|oops)$/.test(value))) return null;
  if (tokens[k].value === "no" && /^(?:part|item|cat|catalog|model|stock|mfg|mfr|order|po|line)$/.test(tokens[k - 1]?.value ?? "")) return null;
  const kind = tokens.slice(start, start + 6).findIndex(({ value }) => KINDS.test(value));
  const named = kind > 0 && !tokens.slice(start, start + kind).some(({ value }) => value === "," || value === ".");
  // "The 30 amp GFCI" is one thing. "No tamper resistant white duplex" goes on about what they do want.
  const whole = named || (first.kind === "brand" && tokens[start + 1]?.kind === "part") || tokens.slice(lead, start).some(({ value }) => value === "the" || value === "los" || value === "las");
  const facts: Token[][] = [[]];
  let to = start;
  for (let i = start; i < tokens.length && i < start + 8; i++) {
    const token = tokens[i];
    if (named && i === start + kind) {
      to = i + 1;
      break;
    }
    if (to > start && /^(?:or|nor|\/|o|ni)$/.test(token.value)) {
      facts.push([]);
      continue;
    }
    if (token.value === "-") continue;
    const isFact = tells(token) || (named && token.kind === "number");
    if (!isFact || (!whole && facts.at(-1)!.length > 0)) break;
    facts.at(-1)!.push(token);
    to = i + 1;
  }
  const said = facts.filter((all) => all.length > 0);
  return said.length > 0 ? { from: k, to, facts: said } : null;
}

export function ruledOutIn(tokens: Token[], index: OwnNos): RuledOut[] {
  const found: RuledOut[] = [];
  for (let k = 0; k < tokens.length; k++) {
    const one = ruledOutAt(tokens, k, index);
    if (!one) continue;
    // "I don't want": who says so belongs to it.
    const before = tokens[k - 1]?.value;
    found.push(/^(?:i|we|but|que)$/.test(before ?? "") ? { ...one, from: k - 1 } : one);
    k = one.to - 1;
  }
  return found;
}

/** The catalog number in "not the QO230" and "no QO230 today", if they name one. */
export const numberIn = ({ facts }: RuledOut): Token | null => facts.flat().find(({ kind }) => kind === "part") ?? null;

/** What a "no" at the start of some words is about: the 230 of "no 230s please" and the "wire nuts" of "no wire nuts". */
export function refusedIn(tokens: Token[]): Token[] {
  const [first, ...rest] = tokens.filter(({ kind }) => kind !== "sign");
  if (!/^(?:no|not|without|sin|minus)$/.test(first?.value ?? "")) return [];
  return rest.filter((token) => tells(token) || token.kind === "unknown" || (token.kind === "number" && token.value.length > 1));
}

/** Whether some words do nothing but rule something out: "not the GFCI ones", "no arc faults please". */
export function onlyRulesOut(tokens: Token[], index: OwnNos): boolean {
  const found = ruledOutIn(tokens, index);
  return found.length > 0 && !tokens.some((token, k) => (tells(token) || token.kind === "unknown" || token.kind === "number") && !found.some(({ from, to }) => k >= from && k < to));
}
