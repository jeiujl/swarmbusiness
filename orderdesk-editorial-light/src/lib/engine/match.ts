import type { Ask, AskWord, Role } from "@/lib/engine/ask";
import type { CatalogIndex, Item } from "@/lib/engine/book-index";
import { choiceSaid, isEither, oddness } from "@/lib/engine/choices";
import { compare, named, type Comparison, type Verdict } from "@/lib/engine/compare";
import { pairKind } from "@/lib/engine/numbers";
import type { Token } from "@/lib/engine/tokens";
import { versionOf } from "@/lib/engine/versions";
import { ASKED_FOR, isDescribing } from "@/lib/engine/words";
import type { MatchMethod } from "@/lib/types";

/**
 * Finds the items an ask could mean and says how sure we are of the best one.
 * The confidence has two halves: how much of the ask the item answers, and how
 * far ahead it is of the next best. Two items that fit equally well are a coin
 * toss, however well they fit.
 */

export interface Found {
  item: Item;
  confidence: number;
  method: MatchMethod;
  comparison: Comparison;
}

export interface Answer {
  /** Null when nothing we stock is what they describe. */
  match: Found | null;
  /** Next best, best first. */
  others: Found[];
  /** Others that fit as well as the match does, so that only the asker can tell. */
  rivals: Found[];
  /** 0 to 100: how well this reading of the words makes sense, whichever item it is. */
  quality: number;
  /** What we chose for them where any would do: the maker, the shape of a capacitor. */
  choice?: string;
  /** "2 breakers": all they said is true of more items than anybody wants listed. */
  isCrowd?: boolean;
}

const NOTHING: Answer = { match: null, others: [], rivals: [], quality: 0 };

/** Rough points for picking candidates, before the real comparison. */
const ROUGH: Record<Role, number> = {
  part: 40, code: 8, noun: 5, feature: 2, fact: 4, brand: 2, number: 3, unknown: 0, support: 0.5,
};
const COMPARED = 36;
/** Slang on file for one maker's drier puts it this far ahead of the same one from another. */
const EITHER = 6;
/** Of more than this many that fit alike, no four are a guess. */
const RIVALS_COUNTED = 8;
/** Below this share of the ask answered, it is something else. */
const TOO_LITTLE = 0.43;
/** A guess this thin is not worth a name. It is listed for the person who asks them. */
const TOO_THIN = 30;
/** Hardly one in twenty would mean it, and then it is not worth a look either. */
const LISTED_FROM = 5;
/** "The big filters" says that there are several, and not which. */
const VAGUE_SIZE = /^(?:big|small|large|long|short|tall|wide|narrow|thick|thin|high|low)$/;
/** "QO120 gfci" is the GFCI one, unless they got the number wrong. */
const VERSION = { ahead: 3, fit: 0.88, unsure: 0.6 };
/** "HOM120, 2 pole" is a riddle, and HOM220 is worth a look. */
const SISTER = { behind: 1.5, fit: 0.6 };

/** What it is worth when two words in a row stand in the description just so. */
const IN_A_ROW = 5;
/** What an item is ahead by that this customer has bought before. */
const BOUGHT = 1.5;
/** What the first of two part numbers in one line is ahead by. */
const WRITTEN_FIRST = 0.5;

/** "multi mount": pairs of describing words that were written side by side. */
function pairsOf({ words }: Ask): string[] {
  const told = words.map(({ role, token }) => (role === "feature" ? token : null));
  return told.flatMap((token, k) => {
    const next = told[k + 1];
    return token?.value && next?.value && token.next === next.at ? [`${token.value} ${next.value}`] : [];
  });
}

const saysSo = (item: Item, pairs: string[]) => {
  const said = ` ${item.sku.description.toLowerCase()} `;
  return pairs.filter((pair) => said.includes(` ${pair} `)).length;
};

const nameOf = (key: string) => key.slice(1, key.indexOf("="));

/** Whether an item is on file as just what a word says, and not merely good for it. */
const saysExactly = ({ sku }: Item, { means }: Token) =>
  means.some((m) => m.startsWith("@") && String(sku.attrs[nameOf(m) as keyof Item["sku"]["attrs"]] ?? "") === m.slice(m.indexOf("=") + 1));

const kindWords = ({ sku }: Item) => sku.kind.split(" ").filter((word) => word !== "and");
/** Whether the other kind is this one with something more to it that nobody asked for. */
function isPlainerKind(best: Item, other: Item, { means, literal }: Ask): boolean {
  const [plain, more] = [kindWords(best), kindWords(other)];
  const extra = more.filter((word) => !plain.includes(word));
  // "1 bx 1/2 straps" are none for strut.
  const special = (item: Item) => kindWords(item).some((word) => item.special.includes(word) && !means.has(word) && !literal.includes(word));
  if (special(other) && !special(best)) return true;
  // Everybody who has an AC disconnect to hang calls it a disconnect.
  return extra.length > 0 && !extra.includes("ac") && plain.every((word) => more.includes(word)) && !extra.some((word) => means.has(word) || literal.includes(word));
}

/**
 * Whether an item does less of what they said than the best one: the 600 V fuse
 * for a 250 V one. It is then no second meaning of their words.
 */
function fallsBehind(best: Comparison, bestItem: Item, other: Comparison, otherItem: Item, ask: Ask): boolean {
  // A bare "24" may be how many they want, so it says nothing against the others.
  const mayCount = (k: number) => ask.words[k].role === "number" && /^\d{1,3}$/.test(ask.words[k].token.value);
  if (other.verdicts.some((verdict, k) => verdict !== "matches" && best.verdicts[k] === "matches" && !mayCount(k))) return true;
  // "3/4 ball valves" are not the ones for gas, and "smoke alarms" are not the combos. They would say so.
  if (isPlainerKind(bestItem, otherItem, ask)) return true;
  return ask.words.some(({ role, token }) => role === "fact" && saysExactly(bestItem, token) && !saysExactly(otherItem, token));
}

export class Matcher {
  private readonly points: Float32Array;
  /** The last word that gave an item points, so that no word counts twice. */
  private readonly given: Int32Array;
  private words = 0;
  private readonly answers = new Map<string, Answer>();
  /** Time spent matching so far. */
  ms = 0;

  constructor(
    private readonly index: CatalogIndex,
    /** Items this account has bought before. */
    private readonly bought: ReadonlySet<string> = new Set(),
  ) {
    this.points = new Float32Array(index.items.length);
    this.given = new Int32Array(index.items.length);
  }

  answer(ask: Ask): Answer {
    if (ask.words.every((word) => word.role === "support" || word.role === "unknown")) return NOTHING;
    const known = this.answers.get(ask.key);
    if (known) return known;
    const started = performance.now();
    const answer = this.fresh(ask);
    this.ms += performance.now() - started;
    this.answers.set(ask.key, answer);
    return answer;
  }

  /** Another version of an item: "the fusible one of the same", "4 two pole 30s" after "12 QO120". */
  version(ask: Ask, of: Item): Answer | null {
    const said = ask.words.filter(({ role }) => role === "fact" || role === "feature" || role === "number").map(({ token }) => token);
    const version = versionOf(this.index, of, said);
    if (!version) return null;
    const comparison: Comparison = {
      item: version.at, score: 0, fit: version.sure ? VERSION.fit : VERSION.unsure, verdicts: ask.words.map(() => "matches"),
      hit: null, alias: null, called: false, versionOf: of,
    };
    const match: Found = { item: version.item, confidence: confidenceOf(comparison, 1), method: "description", comparison };
    return { match, others: [], rivals: [], quality: 100 * comparison.fit };
  }

  /**
   * What an item turns into: "make the 100 amp fuses 60 amp". `agreeing` counts
   * the words that say it is this one they mean.
   */
  turned(ask: Ask, of: Item): { ask: Ask; answer: Answer; agreeing: number } | null {
    const { verdicts } = compare(of, this.index.items.indexOf(of), ask);
    const isAskedFor = (token: Token) => token.means.some((m) => ASKED_FOR.has(m));
    const words = ask.words.filter(({ role, token }, k) =>
      verdicts[k] === "contradicts" ? role === "fact" || role === "number" : role === "feature" && verdicts[k] !== "matches" && isAskedFor(token),
    );
    const other = { ...ask, words };
    const answer = words.length > 0 ? this.version(other, of) : null;
    return answer && { ask: other, answer, agreeing: verdicts.filter((verdict) => verdict === "matches").length };
  }

  /** Which of a few items an ask points at: "the EMT", "the 30 amps". */
  pick(ask: Ask, items: (Item | null)[]): number | null {
    return this.pickAll(ask, items)[0] ?? null;
  }

  /** All of them that it points at equally well, best first: "the wire" is every wire on the list. */
  pickAll(ask: Ask, items: (Item | null)[]): number[] {
    const fitting = items.flatMap((item, i) => {
      if (!item) return [];
      const { score, fit, verdicts } = compare(item, this.index.items.indexOf(item), ask);
      const agrees = ask.words.some(({ role }, k) => role !== "support" && verdicts[k] === "matches");
      const closer = ask.words.some(({ role }, k) => role !== "support" && role !== "noun" && verdicts[k] === "matches");
      return agrees && fit > 0.5 ? [{ i, score, closer }] : [];
    });
    fitting.sort((a, b) => b.score - a.score || a.i - b.i);
    const picked = fitting.filter(({ score }) => score > fitting[0].score - 1);
    const all = picked.map(({ i }) => i);
    // Nothing but the word "wire" is the romex too, though only the THHN has it in its name.
    return picked.length > 0 && !picked.some(({ closer }) => closer) ? [...new Set([...all, ...this.ofKind(ask, items)])] : all;
  }

  /** Those of a few items that some words name, with nothing in them that speaks against it: "the 3 pole ones". */
  named(ask: Ask, items: (Item | null)[]): number[] {
    return items.flatMap((item, i) => {
      if (!item) return [];
      const { verdicts } = compare(item, this.index.items.indexOf(item), ask);
      const told = ask.words.flatMap(({ role, token }, k) => {
        if (role === "support" || role === "unknown") return [];
        // The 2 of "2 pole" is no 2 inch.
        const isMeasure = role === "fact" && token.means.some((m) => m.startsWith("@")) && !token.means.some((m) => m.startsWith("@") && item.keys.has(m));
        return [{ detail: /^(?:fact|feature|brand)$/.test(role), verdict: isMeasure && verdicts[k] === "matches" ? ("silent" as const) : verdicts[k] }];
      });
      const says = (verdict: string, detail?: boolean) => told.some((word) => word.verdict === verdict && (detail === undefined || word.detail === detail));
      if (says("contradicts") || says("covers") || says("silent", false)) return [];
      // "The outdoor disconnect" names the disconnect. "The 2in pvc" names nothing when only the 2 is there.
      return says("matches", false) || (says("matches") && !says("silent")) ? [i] : [];
    });
  }

  /** Those of a few items that belong to the kind of thing it names: "the wire" is the romex and the THHN. */
  ofKind(ask: Ask, items: (Item | null)[]): number[] {
    const kinds = ask.words.filter(({ role }) => role === "noun").flatMap(({ token }) => token.means);
    return items.flatMap((item, i) => {
      if (!item || !kinds.some((kind) => `${item.sku.category} ${item.sku.kind}`.toLowerCase().includes(kind))) return [];
      return compare(item, this.index.items.indexOf(item), ask).verdicts.includes("contradicts") ? [] : [i];
    });
  }

  /** Items that share the most with the ask, by position. */
  private candidates(ask: Ask): number[] {
    const { points, given, index } = this;
    const touched: number[] = [];
    let top = 0;
    const give = (item: number, worth: number) => {
      if (given[item] === this.words) return;
      given[item] = this.words;
      if (points[item] === 0) touched.push(item);
      points[item] += worth;
      if (points[item] > top) top = points[item];
    };
    for (const { token, role } of ask.words) {
      this.words++;
      const worth = ROUGH[role];
      if (worth === 0) continue;
      for (const { item, sure } of token.hits) give(item, (worth * sure) / 100);
      for (const key of token.means) for (const item of index.postings.get(key) ?? []) give(item, worth);
    }
    const near = touched.filter((item) => points[item] >= top - 14);
    if (near.length > COMPARED) near.sort((a, b) => points[b] - points[a] || a - b);
    for (const item of touched) points[item] = 0;
    return near.slice(0, COMPARED);
  }

  /** The sister of an item found by its number, when the words beside the number say that they want another one. */
  private sister(named: Comparison, ask: Ask): Comparison | null {
    const { index } = this;
    const item = index.items[named.item];
    const amiss = ask.words.filter(({ role }, k) => role !== "part" && role !== "support" && named.verdicts[k] !== "matches");
    const wanted = amiss.filter(({ token }) => token.means.some((m) => ASKED_FOR.has(m)));
    const version = versionOf(index, item, wanted.map(({ token }) => token));
    if (version) {
      const fit = version.sure ? VERSION.fit : VERSION.unsure;
      return { ...named, item: version.at, verdicts: answeredBy(version.item, ask, named), score: named.score + VERSION.ahead, fit, hit: null, alias: null, versionOf: item };
    }
    const against = ask.words.filter(({ role }, k) => role === "fact" && named.verdicts[k] === "contradicts");
    const other = versionOf(index, item, against.map(({ token }) => token));
    return other && { ...named, item: other.at, verdicts: answeredBy(other.item, ask, named), score: named.score - SISTER.behind, fit: SISTER.fit, hit: null, alias: null, versionOf: item };
  }

  private owned = ({ item }: Comparison): number => (this.bought.has(this.index.items[item].sku.id) ? 1 : 0);

  private fresh(ask: Ask): Answer {
    const { items } = this.index;
    const pairs = pairsOf(ask);
    // "4 QO120 (or BR120)": of two numbers that say as much, they want the one they wrote first.
    const [first, second] = ask.words.filter(({ token }) => token.kind === "part");
    let compared = this.candidates(ask).map((position) => {
      const comparison = compare(items[position], position, ask);
      comparison.score += BOUGHT * this.owned(comparison);
      comparison.score += IN_A_ROW * saysSo(items[position], pairs);
      if (second && first.token.hits.some(({ item }) => item === position)) comparison.score += WRITTEN_FIRST;
      return comparison;
    });
    if (compared.length === 0) return NOTHING;
    const ranked = (a: Comparison, b: Comparison) => b.score - a.score || a.item - b.item;
    compared.sort(ranked);
    const sister = compared[0].hit && this.sister(compared[0], ask);
    if (sister) compared = [...compared.filter((c) => c.item !== sister.item), sister].sort(ranked);
    const either = compared.filter((c) => c.score > compared[0].score - EITHER && c.fit >= compared[0].fit && !c.hit && isEither(items[c.item], items[compared[0].item]));
    // Of items that are the same to them, the usual one, and of two makers the one we hold more of.
    const [taken = compared[0]] = [...either].sort((a, b) => this.owned(b) - this.owned(a) || oddness(items[a.item]) - oddness(items[b.item]) || items[b.item].usual - items[a.item].usual);
    const best = compared[0].hit ? compared[0] : taken;
    const same = compared[0].hit ? [] : either.filter((c) => c !== best && !fallsBehind(best, items[best.item], c, items[c.item], ask));
    if (best !== compared[0]) best.score = compared[0].score;
    const rest = compared.filter((c) => c !== best);

    const found = (comparison: Comparison, share: number): Found => ({
      item: items[comparison.item],
      confidence: confidenceOf(comparison, share),
      method: methodOf(comparison),
      comparison,
    });
    const weight = (c: Comparison) => Math.exp(c.score - best.score);
    // Everything they said is true of the best one: whatever answers less of it is out.
    // In "2 gal blue paint" the word nobody knows is the one that says what it is.
    const isPadding = ({ role }: AskWord) => role === "support" || (role === "unknown" && (ask.hasNoun || best.hit !== null));
    const isWhole = best.verdicts.every((verdict, k) => verdict === "matches" || isPadding(ask.words[k]));
    const against = rest.filter((c) => !same.includes(c) && !(isWhole && fallsBehind(best, items[best.item], c, items[c.item], ask)));
    const total = 1 + against.slice(0, RIVALS_COUNTED).reduce((sum, c) => sum + weight(c), 0);

    // What is left over still has to have something to do with the ask.
    const isKind = ({ item }: Comparison) => ask.words.some(({ head, token }) => head && items[item].kind.some((word) => word.means.some((key) => token.means.includes(key))));
    const others = rest
      .filter((c) => c.score > best.score - 9 && (c.score > 0 || (best.score <= 0 && c.score > best.score - 3)) && c.fit > 0.2)
      // Beside a smoke alarm, the battery "for smokes" is no second thought.
      .filter((c) => !isKind(best) || isKind(c))
      .slice(0, 4)
      .map((c) => found(c, weight(c) / total))
      .filter(({ confidence }) => confidence >= LISTED_FROM);
    const crowd = against.filter((c) => c.score > best.score - 1.2).length + 1;
    const share = crowd > RIVALS_COUNTED ? 1 / crowd : 1 / total;
    const match = found(best, share);
    // "Visionpro 8000" is all of a name, however much more there is to the thing.
    // What they bought before chooses between items that fit. It makes none fit.
    const isLittle = best.score - BOUGHT * this.owned(best) <= 0 && !(best.fit === 1 && alikeIn(best, ask).length > 1);
    const hopeless = !hasReason(best, ask) || best.fit < TOO_LITTLE || share < 0.04 || isLittle || match.confidence < TOO_THIN || isAnotherThing(match, ask);
    if (hopeless) {
      const isMet = best.verdicts.every((verdict, k) => verdict === "matches" || VAGUE_SIZE.test(ask.words[k].token.value));
      const isCrowd = crowd > RIVALS_COUNTED && (isMet || alikeIn(best, ask).every(isFamily));
      const listed = isCrowd ? [] : [found(best, 1 / total), ...others].filter((other) => isWorthShowing(other, ask)).slice(0, 4);
      return { match: null, others: listed, rivals: [], quality: 100 * best.fit * 0.5, ...(isCrowd && isMet && { isCrowd }) };
    }
    return {
      match,
      others,
      rivals: others.filter((o) => o.comparison.score > best.score - 2 && against.includes(o.comparison)),
      quality: best.hit ? match.confidence : 100 * best.fit * (0.5 + 0.5 * share),
      ...(same.length > 0 && { choice: choiceSaid(items[best.item], same.map((c) => items[c.item])) }),
    };
  }
}

/** "5 lbs duct seal" and a capacitor of 5 MFD have a five in common, and that is nothing. */
/** What the item they numbered lacks, its sister has. */
const answeredBy = ({ keys }: Item, { words }: Ask, { verdicts }: Comparison): Verdict[] =>
  words.map(({ token }, i) => (token.means.some((key) => keys.has(key)) ? "matches" : verdicts[i]));

const hasReason = ({ hit, alias, verdicts, versionOf }: Comparison, { words }: Ask) =>
  hit !== null || alias !== null || versionOf !== null || words.some(({ role, token }, k) => /^(?:matches|covers)$/.test(verdicts[k]) && role !== "support" && !(role === "number" && /^\d{1,2}$/.test(token.value)));

const answers = (verdict: Verdict) => verdict === "matches" || verdict === "covers";
/** What tells one item from another beside its name: a rating, a type, a size, and no bare "4". */
const tellsWhich = ({ role, token }: AskWord) => /^(?:part|code|fact|feature)$/.test(role) || (role === "number" && !/^\d{1,2}$/.test(token.value));
/** So many figures that agree are no accident: "40 amp 2 pole 24 volt". */
const ENOUGH = 3;
/** What says by itself which kind of goods it is, when nobody names them. */
const TELLS_KIND = /^@(?:dims|family|merv|frame|refrigerant|mfd|material)=/;

const tellsKind = ({ role, token }: AskWord) =>
  role === "code" || (role === "feature" && token.means.some(isDescribing)) || pairKind(token.value) !== null || token.means.some((key) => TELLS_KIND.test(key));

const isFamily = ({ token }: AskWord) => token.means.some((key) => key.startsWith("@family="));

/** What an item has of all they said, beside the name. */
const alikeIn = ({ verdicts }: Comparison, { words }: Ask) => words.filter((word, k) => !word.head && tellsWhich(word) && answers(verdicts[k]));

/**
 * "Water heater" and "overload heater" share a word and are two things, and so
 * are "transfer switch" and "float switch". Unless a rating or a size is alike
 * as well, one is no guess for the other. A connector that only some people
 * call one is none at all when it is not of the kind they want.
 */
function isAnotherThing({ item, comparison }: Found, ask: Ask): boolean {
  const { kind, nouns, names } = item;
  const { words, means } = ask;
  const { hit, alias, verdicts, versionOf } = comparison;
  if (hit || alias || versionOf) return false;
  const head = words.find((word) => word.head);
  const alike = alikeIn(comparison, ask);
  const open = words.filter((word, k) => !word.lent && !answers(verdicts[k]) && !VAGUE_SIZE.test(word.token.value));
  const theirs = open.some(({ role, phrase }) => role === "unknown" || (role === "feature" && (!head || phrase === head.phrase)) || (role === "brand" && !head));
  // "Milwaukee M18 batteries": an AA has nothing of that but the name. "QO2125": and a QO115 nothing but the QO.
  const unmet = open.filter((word) => word.role === "brand" || tellsWhich(word));
  if (alike.length === 0 ? unmet.length > 1 : alike.every(isFamily) && unmet.some(({ role }) => role === "number" || role === "code")) return true;
  if (!theirs) return false;
  // "Zinsco type Q 20A double pole": whatever that is, a plug of 20 A is none. "Siemens 20A singles" are what we have of Siemens.
  if (!head) {
    const isTold = named(item, ask) || words.some(({ role }, k) => role === "brand" && answers(verdicts[k]));
    return !isTold && alike.length < ENOUGH && !alike.some((word) => tellsKind(word) || word.token.means.some((key) => names.has(key)));
  }
  return !head.token.means.some((key) => nouns.has(key)) || (alike.length === 0 && kind.some((word) => !word.means.some((key) => means.has(key))));
}

/** A guess helps when it is at least the kind of thing they ask for. A check valve is no portable generator. */
function isWorthShowing(found: Found, ask: Ask): boolean {
  const { confidence, comparison } = found;
  const { hit, alias, fit, verdicts } = comparison;
  if (hit !== null || alias !== null) return true;
  if (!hasReason(comparison, ask) || 97 * fit < TOO_THIN || confidence < LISTED_FROM || isAnotherThing(found, ask)) return false;
  return ask.words.some(({ head }, k) => head && verdicts[k] === "matches") || !ask.words.some(({ head, role }, k) => (head || role === "unknown") && verdicts[k] !== "matches");
}

function methodOf({ hit, alias }: Comparison): MatchMethod {
  if (!hit) return alias ? "alias" : "description";
  if (hit.kind === "cross") return "cross-reference";
  if (hit.kind === "words") return "description";
  if (hit.how === "repaired" || hit.how === "changed") return "corrected";
  if (hit.how !== "exact") return "partial";
  return hit.kind === "house" ? "house-number" : hit.kind === "alias" ? "alias" : "part-number";
}

/** A number we had to change is always worth a look, whatever the words beside it say. */
const CHANGED_AT_MOST = 89;

function confidenceOf(comparison: Comparison, share: number): number {
  const { hit, fit, verdicts } = comparison;
  if (!hit) return Math.round(97 * fit * share);
  // Words that agree make a damaged number surer. Two are as good as knowing.
  const agreeing = verdicts.filter((verdict) => verdict === "matches").length - 1;
  const sure = hit.sure < 97 ? hit.sure + (97 - hit.sure) * Math.min(0.7, agreeing * 0.35) : hit.sure;
  return Math.round(Math.min(sure, hit.how === "changed" ? CHANGED_AT_MOST : 100) * fit * share);
}
