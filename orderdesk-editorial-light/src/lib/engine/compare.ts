import { ALONE, type Ask, type AskWord } from "@/lib/engine/ask";
import { CALLED, type Item } from "@/lib/engine/book-index";
import { comesAs } from "@/lib/engine/convert";
import { insteadOf } from "@/lib/engine/instead";
import { asFraction, worth } from "@/lib/engine/numbers";
import type { PartHit } from "@/lib/engine/part-numbers";
import type { Token } from "@/lib/engine/tokens";
import { ASKED_FOR, attribute, numberKey, singular, type Meaning } from "@/lib/engine/words";

/**
 * One item held against one ask. Two numbers come out. `score` ranks items
 * against each other, in steps where about 3 is "twenty times likelier". `fit`
 * says how much of the ask the item really answers, 1 being all of it.
 */

export type Verdict =
  | "matches"
  /** Not the figure asked for, and good for it: a 440 V capacitor where 370 is asked. */
  | "covers"
  /** The item says nothing about it. */
  | "silent"
  /** The item says something else. */
  | "contradicts";

export interface Comparison {
  item: number;
  score: number;
  fit: number;
  /** One verdict per word of the ask. */
  verdicts: Verdict[];
  hit: PartHit | null;
  /** Something on the item's list of slang says exactly this. */
  alias: string | null;
  /** The slang is all they wrote, so it names the item by itself. */
  called: boolean;
  /** The item they named, when this is the version of it that they describe: "QO120 gfci". */
  versionOf: Item | null;
}

/** What each kind of word is worth when it matches, and what it costs when it does not. */
const WORTH: Record<AskWord["role"], { match: number; miss: number; fit: number }> = {
  part: { match: 14, miss: -8, fit: 0.6 },
  code: { match: 5, miss: -4, fit: 0.6 },
  noun: { match: 4, miss: -2, fit: 0.75 },
  feature: { match: 2, miss: -1.5, fit: 0.9 },
  fact: { match: 3, miss: -1, fit: 0.9 },
  brand: { match: 2, miss: -2, fit: 0.88 },
  number: { match: 2.5, miss: -2.5, fit: 0.7 },
  unknown: { match: 2, miss: -0.5, fit: 0.9 },
  support: { match: 0.7, miss: 0, fit: 1 },
};
const HEAD_MISS = { score: -5, fit: 0.4 };
/** The thing goes by a wider word than its own: "3/4 fitting", "1/2 galvanized pipe". */
const NEARLY = { score: 0, fit: 0.88 };
/** They want it hospital grade, and this one is not. */
const SPECIAL_MISS = { score: -4, fit: 0.6 };
/** The word stands in the item's description, and the item is something else: a lamp "for ballast bypass". */
const HEAD_IN_PASSING = { score: 0.5, fit: 0.72 };
const CONTRADICTION = { score: -6, fit: 0.35 };
/** Of several that are not it, the one with the same first figure comes first: 10/4 for 10/3. */
const NEAR = 1;
const FAMILY_CROSSED = { score: -10, fit: 0.1 };
/** A different length or weight is often a cut or another pack of the same thing. */
const SOFT = { score: -2.5, fit: 0.75 };
/**
 * Next to a part number the other words are a check, not the evidence. This much
 * of the doubt they raise is kept.
 */
const BESIDE_A_NUMBER: Record<AskWord["role"], number> = {
  part: 0.7, code: 0.15, noun: 0.6, feature: 0.2, fact: 0.6, brand: 0.5, number: 0.2, unknown: 0, support: 0,
};
/** "HOM120 arc fault": the number is for the plain one, and that is not what they want. */
const ASKED_BESIDE_A_NUMBER = 0.85;
/** "FRN-R-30 holders": the number is for the fuse, and they want what it sits in. */
const GOES_WITH_IT = 0.3;
/** A borrowed word was our guess, so an item that answers otherwise is let off half the doubt. */
const LENT = 0.5;
const SOFT_FACTS = new Set(["lengthFt", "weightLb", "percent", "deep", "kaic", "frame", "va", "btu", "tons"]);
/** What only a panel is counted by. */
const PANEL_FACTS = new Set(["spaces", "circuits"]);
/** A panel of 42 spaces will do for 40, and one of 60 is another job. */
const ROOM = 1.25;

/** Ratings that are a ceiling: the item is right for anything below. */
const RATED = new Set(["fuses", "disconnects", "wire", "capacitors", "devices"]);

const nameOf = (key: Meaning) => key.slice(1, key.indexOf("="));
const valueOf = (key: Meaning) => key.slice(key.indexOf("=") + 1);

/** Whether an item good for more than was asked will do. */
function covers(item: Item, name: string, asked: string, accepted: Set<string>): boolean {
  if (name === "volts" && RATED.has(item.sku.category)) {
    const most = Math.max(...[...accepted].map(Number).filter((v) => v > 0));
    const least = item.sku.category === "capacitors" ? most * 0.8 : 0;
    return Number(asked) < most && Number(asked) >= least;
  }
  // "Approx 3000 lumens" is a class of lamp, and 2950 is in it.
  if (name === "lumens") return [...accepted].some((value) => Math.abs(Number(value) - Number(asked)) <= Number(value) * 0.08);
  if (PANEL_FACTS.has(name)) return [...accepted].some((value) => Number(value) > Number(asked) && Number(value) <= Number(asked) * ROOM);
  // The trade says brass for the bronze body of a valve.
  if (name === "material") return asked === "brass" && accepted.has("bronze");
  if (name === "hp" && accepted.size > 1) {
    // A motor marked 1/2-1/6 HP does every size in between.
    const sizes = [...accepted].filter((v) => !/\d-\d+\//.test(v) || /^\d+-\d+\/\d+$/.test(v)).map(worth).filter((v) => v > 0);
    return worth(asked) >= Math.min(...sizes) && worth(asked) <= Math.max(...sizes);
  }
  return false;
}

/**
 * "1/2 x 10 emt" is a size and a length, and answers to both. An item that has
 * its own dimensions says itself what they are.
 */
function answersBySide(item: Item, token: Token): boolean {
  if (item.facts.has("dims")) return false;
  const sides = token.means.find((m) => m.startsWith("@dims="))?.slice(6).split("x") ?? [];
  return sides.length > 0 && new Set(sides).size === sides.length && sides.every((side) => item.keys.has(numberKey(side)));
}

/** "Line set 1/4 x 3/8 x 50" is two sizes and a length. */
function answersWithLength(item: Item, asked: string, accepted: Set<string>): boolean {
  const sides = asked.split("x");
  const length = sides.pop();
  return sides.length === 2 && length !== undefined && accepted.has(sides.join("x")) && item.facts.get("lengthFt")?.has(length) === true;
}

/** What is measured in a unit of its own, so that 60 of one is not 60 of another. */
const MEASURED = ["amps", "mfd", "hp", "volts", "watts", "poles", "phase", "gang", "ways", "awg", "rpm", "kaic", "tons", "va", "conductors", "spaces", "circuits", "kelvin", "lumens", "psi", "merv"];

/** Sizes and parts are counted as well: neither a pad 36x36x3 nor a fan of 3 blades is for 3 tons. */
const SIZED = ["size", "lengthFt", "weightLb", "blades", "bolts", "teeth", "degrees"];

/** The 60 of a 60 MFD capacitor says nothing to somebody who asks for 60 amps, nor the 10 of 10 kAIC to one who wants 10 gauge. */
function measuresOther(item: Item, token: Token, key: Meaning): boolean {
  const asked = token.means.filter((m) => m.startsWith("@")).map(nameOf);
  return asked.length > 0 && [...MEASURED, ...SIZED].some((name) => !asked.includes(name) && item.facts.get(name)?.has(key.slice(2)) === true);
}

/** The (3) of a box with three hubs is no 3 ton. "#5" may well be the "No 5" of a pipe dope. */
const isBareDigit = ({ means }: Token, key: Meaning) => /^n:\d$/.test(key) && !means.some((m) => m.startsWith("@awg="));

/** How an item answers one fact. Nearly all we sell is for AC and hardly ever says so, but DC would be said. */
function factVerdict(item: Item, token: Token): Verdict {
  const { current } = token;
  if (current && item.current.size > 0 && !item.current.has(current)) return "contradicts";
  const verdict = valueVerdict(item, token);
  return current === "DC" && item.current.size === 0 && verdict !== "contradicts" ? "silent" : verdict;
}

/** The same without the kind of volts, going by every attribute the words could state. */
function valueVerdict(item: Item, token: Token): Verdict {
  let verdict: Verdict = "silent";
  let plainWord = false;
  for (const key of token.means) {
    if (!key.startsWith("@")) {
      plainWord ||= item.keys.has(key) && !isBareDigit(token, key) && !measuresOther(item, token, key);
      continue;
    }
    if (item.keys.has(key)) return "matches";
    const accepted = item.facts.get(nameOf(key));
    if (!accepted && PANEL_FACTS.has(nameOf(key))) return "contradicts";
    if (!accepted) continue;
    if (nameOf(key) === "dims" && answersWithLength(item, valueOf(key), accepted)) return "matches";
    if (covers(item, nameOf(key), valueOf(key), accepted)) return "covers";
    verdict = "contradicts";
  }
  if (plainWord && verdict === "silent") return "matches";
  return answersBySide(item, token) ? "matches" : verdict;
}

/** How plainly the item says one of the things a token may stand for, 0 when it does not. */
function strength(item: Item, token: Token): number {
  let best = 0;
  for (const key of token.means) best = Math.max(best, item.keys.get(key) ?? 0);
  if (best === 0 && token.kind === "number") {
    const fraction = asFraction(token.value);
    if (fraction) best = item.keys.get(numberKey(fraction)) ?? 0;
  }
  return best;
}

interface Said {
  text: string;
  worth: number;
  /** The slang is all they wrote. */
  whole: boolean;
}

/** Slang on file that the ask says completely. Word for word is worth more than in other words. */
function aliasSaid(item: Item, ask: Ask): Said | null {
  let best: Said | null = null;
  const literal = ` ${ask.around} `;
  for (const { text, tokens, literal: written } of item.aliases) {
    if (tokens.length === 0) continue;
    const wordForWord = literal.includes(` ${written} `);
    if (!wordForWord && !tokens.every((means) => means.some((m) => ask.means.has(m)))) continue;
    const whole = ask.literal === written || ask.around === written;
    const worth = Math.min(3, 1 + tokens.length * 0.5) + (wordForWord ? 2.5 : 0) + (whole ? 2 : 0);
    if (!best || worth > best.worth) best = { text, worth, whole };
  }
  return best;
}

function bestHit(ask: Ask, position: number): PartHit | null {
  let best: PartHit | null = null;
  for (const { token } of ask.parts) {
    for (const hit of token.hits) if (hit.item === position && (!best || hit.sure > best.sure)) best = hit;
  }
  return best;
}

/** The number they give is for what the goods go on. */
const NOT_IT = 0.75;

/** What rules an item out. It has to stay below everything that is only less of a fit. */
const RULED_OUT = { score: -12, fit: 0.2 };

/** Whether an item has a fact they do not want. "Non-programmable" has the word and not the fact. */
function hasIt(item: Item, position: number, token: Token): boolean {
  if (token.kind === "part") return token.hits.some((hit) => hit.item === position);
  if (token.means.some((word) => item.lacking.has(word))) return false;
  return token.kind === "fact" ? factVerdict(item, token) === "matches" : strength(item, token) > 0;
}

const isFamily = (token: Token) => token.means.some((m) => m.startsWith("@family="));

export const isOnlyNear = ({ names, near }: Item, { means }: Token) => means.some((m) => near.has(m)) && !means.some((m) => names.has(m) && !near.has(m));

/** A panel light is no panel with 40 spaces. */
const isNoPanel = ({ facts }: Item, { means }: Token) => means.some((m) => m.startsWith("@") && PANEL_FACTS.has(nameOf(m)) && !facts.has(nameOf(m)));

export function compare(item: Item, position: number, ask: Ask): Comparison {
  let score = item.usual * 0.6;
  let fit = 1;
  let missed = false;
  const verdicts: Verdict[] = [];
  const hit = bestHit(ask, position);
  const said = hit ? null : aliasSaid(item, ask);
  // "HOM120 breaker plug-on": they say what it is, and the rest is only more about it.
  const nameOfIt = hit?.how === "exact" ? ask.words.find(({ token, role }) => role === "noun" && token.means.some((m) => item.names.has(m))) : undefined;

  for (const word of ask.words) {
    const { token, role, head, lent, ofMachine, phrase } = word;
    const { match, miss: cost, fit: share } = WORTH[role];
    const miss = (as: AskWord["role"], points: number, left: number, kept = BESIDE_A_NUMBER[as]) => {
      if (ofMachine && points > CONTRADICTION.score) return;
      score += points;
      // The columns behind a complete number count and price it.
      const beside = (nameOfIt && as === "noun" && phrase === nameOfIt.phrase) || (hit?.how === "exact" && as === "number" && /^\d+(?:\.\d{2})?$/.test(token.value)) ? 0 : kept;
      fit *= 1 - (1 - left) * (hit ? beside : lent ? LENT : 1);
      missed = true;
    };
    if (role === "part") {
      const found = token.hits.find((h) => h.item === position);
      verdicts.push(found ? "matches" : "contradicts");
      // Our own number comes before the same number of a maker we do not carry.
      if (found) score += (match * found.sure) / 100 - (found.kind === "cross" ? 2.5 : 0);
      else if (!ask.either) miss(role, cost, share);
      continue;
    }
    if (role === "brand" && ask.either) {
      verdicts.push(strength(item, token) > 0 ? "matches" : "silent");
      continue;
    }
    if (role === "fact") {
      const verdict = factVerdict(item, token);
      verdicts.push(verdict);
      if (verdict === "matches") score += match;
      else if (verdict === "covers") {
        score += match - 1.2;
        fit *= 0.86;
      } else if (verdict === "silent") miss("unknown", cost, share);
      else if (isFamily(token) || isNoPanel(item, token)) miss(role, FAMILY_CROSSED.score, FAMILY_CROSSED.fit);
      else {
        const soft = token.means.every((m) => !m.startsWith("@") || SOFT_FACTS.has(nameOf(m)));
        miss(role, soft ? SOFT.score : CONTRADICTION.score, soft ? SOFT.fit : CONTRADICTION.fit);
      }
      continue;
    }
    // "3/8 copper, 50 ft coil" is how it comes. A "condenser coil" is no coil cleaner.
    const how = token.unit && role === "unknown" ? (comesAs(item.sku, token.unit) ? CALLED : 0) : strength(item, token);
    // "9 volts" is a battery of nine volts, and not everything with a battery in it.
    const lacks = role === "noun" && how > 0 && token.means.some((m) => m.startsWith("@") && !item.keys.has(m)) && token.means.some((m) => !m.startsWith("@") && item.keys.has(m));
    // "Eaton QO120": one of the two is a slip, and only they know which.
    if (role === "brand" && how === 0 && hit?.how === "exact") {
      verdicts.push("contradicts");
      miss(role, cost, share, 1);
      continue;
    }
    const passing = head && role !== "feature" && how > 0 && token.means.length > 0 && !token.means.some((m) => item.names.has(m));
    const instead = how === 0 ? insteadOf(item, word, ask) : null;
    verdicts.push(how > 0 && !passing && !lacks ? "matches" : "silent");
    // What is made for a heat pump is no heat pump, and what is soldered is no solder.
    const lost = passing && token.means.some((m) => ALONE.has(m)) ? HEAD_MISS : HEAD_IN_PASSING;
    if (passing || lacks) miss(role, lost.score, lost.fit);
    else if (how > 0) {
      // A number on the end of a part number tells more than one in passing.
      const plainly = how > CALLED || (role === "number" && token.value.length > 2);
      score += plainly || role === "support" ? match : match * 0.65;
      if ((head || !ask.hasNoun) && !hit && !said && isOnlyNear(item, token)) miss(role, NEARLY.score, NEARLY.fit);
    } else if (instead) {
      verdicts[verdicts.length - 1] = "contradicts";
      miss("fact", CONTRADICTION.score, CONTRADICTION.fit);
      if (instead.isNear) score += NEAR;
    } else if (role === "support" || (hit && item.lastNames.has(singular(token.value)) && !token.unit)) score += cost;
    else if (head && hit && role !== "noun") {
      verdicts[verdicts.length - 1] = "contradicts";
      miss(role, HEAD_MISS.score, HEAD_MISS.fit, GOES_WITH_IT);
    } else if (head) miss(role, HEAD_MISS.score, HEAD_MISS.fit);
    else if (token.means.some((m) => ASKED_FOR.has(m))) miss(role, SPECIAL_MISS.score, SPECIAL_MISS.fit, ASKED_BESIDE_A_NUMBER);
    else miss(role, cost, share);
  }

  // A roll of six green is wire, and no capacitor of 6 MFD.
  if (!hit && !comesAs(item.sku, ask.unit)) {
    score -= 3;
    fit *= 0.6;
  }

  // Their own number comes before any words around it.
  if (!hit && ask.against.some((facts) => facts.every((token) => hasIt(item, position, token)))) {
    score += RULED_OUT.score;
    fit *= RULED_OUT.fit;
    missed = true;
  }

  // What is made for a C240A is no C240A, unless that is what they call it.
  if (hit && ask.parts.some(({ isFor }) => isFor) && !ask.words.some(({ token, role }) => role === "noun" && token.means.some((m) => item.names.has(m)))) {
    score += HEAD_MISS.score;
    fit *= NOT_IT;
    missed = true;
  }

  let special = 0;
  for (const key of item.special) if (!ask.means.has(key)) score -= special++ === 0 ? 2.5 : 1;
  let extra = 0;
  for (const key of item.features) if (extra < 4 && !ask.means.has(key)) extra++;
  score -= extra * 0.25;

  // "4 sq box 2-1/8" says more than the slang does, and this one is not that deep.
  if (said) score += missed && !said.whole ? said.worth * 0.5 : said.worth;
  if (said?.whole) {
    fit = 1;
    missed = false;
  }
  if (!ask.hasNoun && item.nouns.size > 0 && !named(item, ask)) {
    score -= said ? 0 : 2.5;
    if (!hit && !said && (missed || !tellsEnough(item, ask, verdicts))) fit *= 0.8;
  }
  return { item: position, score, fit, verdicts, hit, alias: missed ? null : (said?.text ?? null), called: said?.whole ?? false, versionOf: null };
}

/** Units that say something about the goods. Anything comes by the piece. */
const isTellingUnit = (unit: Ask["unit"]) => unit !== null && unit !== "EA" && unit !== "PR" && unit !== "DOZEN" && unit !== "HUNDRED" && unit !== "THOUSAND" && unit !== "LOAD";
/** What only one kind of thing is measured by. Many things have amps and poles. */
const TELLING_FACTS = new Set(["dims", "frame", "family", "merv", "ways"]);

/**
 * Whether what they said is enough without the noun: "3 cases 12x24x2", "50 ft
 * 3/0", "single pole decora". Two things have to be said, and one of them has
 * to tell what kind of goods it is.
 */
function tellsEnough({ sku, extras }: Item, { words, unit }: Ask, verdicts: Verdict[]): boolean {
  // "2 gal blue paint": the word nobody here knows is the one that says what it is.
  if (words.some(({ role }, k) => role === "unknown" && verdicts[k] !== "matches")) return false;
  // "3 usb chargers" are no receptacle that comes with one.
  const right = words.filter(({ role, token }, k) => verdicts[k] === "matches" && role !== "support" && !token.means.some((m) => extras.has(m)));
  const said = right.filter(({ role, token }) => role === "fact" || role === "feature" || role === "code" || (role === "number" && !/^\d{1,2}$/.test(token.value))).length;
  const byUnit = isTellingUnit(unit) && comesAs(sku, unit) && (unit === "FT" ? sku.uom === "FT" || sku.pack?.unit === "FT" : unit === "RL" || unit === "STICK" || sku.uom === unit);
  const tells = byUnit || right.some(({ role, token }) => role === "feature" || role === "code" || token.means.some((m) => m.startsWith("@") && TELLING_FACTS.has(nameOf(m))));
  // "1 roll 6 green" says a gauge, but "Release 1" is only a word and a number.
  const facts = right.filter(({ role }) => role === "fact").length;
  const figures = right.filter(({ role, token }) => role === "number" && /^\d{1,2}$/.test(token.value)).length;
  return tells && said + (byUnit ? 1 : 0) + (facts > 0 ? Math.min(1, figures) : 0) >= 2 && said > 0;
}

/** Whether something in the ask names this kind of item without its noun. */
export function named(item: Item, ask: Ask): boolean {
  return item.namedBy.some((key) => {
    if (!key.startsWith("@") || key.includes("=")) return ask.means.has(key);
    const value = item.sku.attrs[key.slice(1) as keyof Item["sku"]["attrs"]];
    if (value === undefined) return false;
    // "45/5" says capacitor even when nobody writes MFD. "12" does not say wire, and "5" says nothing.
    return ask.means.has(attribute(key.slice(1), value)) || (key !== "@awg" && String(value).length > 1 && ask.means.has(numberKey(value)));
  });
}
