import type { Ask, Role } from "@/lib/engine/ask";
import type { CatalogIndex, Item } from "@/lib/engine/book-index";
import { compare, type Comparison } from "@/lib/engine/compare";
import type { Token } from "@/lib/engine/tokens";
import { versionOf } from "@/lib/engine/versions";
import { ASKED_FOR } from "@/lib/engine/words";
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
}

const NOTHING: Answer = { match: null, others: [], rivals: [], quality: 0 };

/** Rough points for picking candidates, before the real comparison. */
const ROUGH: Record<Role, number> = {
  part: 40, code: 8, noun: 5, feature: 2, fact: 4, brand: 2, number: 3, unknown: 0, support: 0.5,
};
const COMPARED = 36;
const RIVALS_COUNTED = 8;
/** Below this share of the ask answered, it is something else. */
const TOO_LITTLE = 0.43;
/** A guess this thin is not worth a name. It is listed for the person who asks them. */
const TOO_THIN = 30;
/** "QO120 gfci" is the GFCI one, unless they got the number wrong. */
const VERSION = { ahead: 3, fit: 0.88, unsure: 0.6 };
/** "HOM120, 2 pole" is a riddle, and HOM220 is worth a look. */
const SISTER = { behind: 1.5, fit: 0.6 };

/** What it is worth when two words in a row stand in the description just so. */
const IN_A_ROW = 5;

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
      return agrees && fit > 0.5 ? [{ i, score }] : [];
    });
    fitting.sort((a, b) => b.score - a.score || a.i - b.i);
    return fitting.filter(({ score }) => score > fitting[0].score - 1).map(({ i }) => i);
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
      return { ...named, item: version.at, score: named.score + VERSION.ahead, fit, hit: null, alias: null, versionOf: item };
    }
    const against = ask.words.filter(({ role }, k) => role === "fact" && named.verdicts[k] === "contradicts");
    const other = versionOf(index, item, against.map(({ token }) => token));
    return other && { ...named, item: other.at, score: named.score - SISTER.behind, fit: SISTER.fit, hit: null, alias: null, versionOf: item };
  }

  private fresh(ask: Ask): Answer {
    const { items } = this.index;
    const pairs = pairsOf(ask);
    let compared = this.candidates(ask).map((position) => {
      const comparison = compare(items[position], position, ask);
      if (this.bought.has(items[position].sku.id)) comparison.score += 1.5;
      comparison.score += IN_A_ROW * saysSo(items[position], pairs);
      return comparison;
    });
    if (compared.length === 0) return NOTHING;
    const ranked = (a: Comparison, b: Comparison) => b.score - a.score || a.item - b.item;
    compared.sort(ranked);
    const sister = compared[0].hit && this.sister(compared[0], ask);
    if (sister) compared = [...compared.filter((c) => c.item !== sister.item), sister].sort(ranked);
    const [best, ...rest] = compared;

    const found = (comparison: Comparison, share: number): Found => ({
      item: items[comparison.item],
      confidence: confidenceOf(comparison, share),
      method: methodOf(comparison),
      comparison,
    });
    const weight = (c: Comparison) => Math.exp(c.score - best.score);
    const total = 1 + rest.slice(0, RIVALS_COUNTED).reduce((sum, c) => sum + weight(c), 0);

    // What is left over still has to have something to do with the ask.
    const others = rest
      .filter((c) => c.score > best.score - 9 && c.score > 0 && c.fit > 0.2)
      .slice(0, 4)
      .map((c) => found(c, weight(c) / total));
    const crowd = rest.filter((c) => c.score > best.score - 1.2).length + 1;
    const share = crowd > RIVALS_COUNTED ? 1 / crowd : 1 / total;
    const match = found(best, share);
    const hopeless = !hasReason(best, ask) || best.fit < TOO_LITTLE || share < 0.04 || best.score <= 0 || match.confidence < TOO_THIN;
    if (hopeless) return { match: null, others: [match, ...others].filter((other) => isWorthShowing(other, ask)).slice(0, 4), rivals: [], quality: 100 * best.fit * 0.5 };
    return {
      match,
      others,
      rivals: others.filter((o) => o.comparison.score > best.score - 2),
      quality: best.hit ? match.confidence : 100 * best.fit * (0.5 + 0.5 * share),
    };
  }
}

/** "5 lbs duct seal" and a capacitor of 5 MFD have a five in common, and that is nothing. */
const hasReason = ({ hit, alias, verdicts, versionOf }: Comparison, { words }: Ask) =>
  hit !== null || alias !== null || versionOf !== null || words.some(({ role, token }, k) => /^(?:matches|covers)$/.test(verdicts[k]) && role !== "support" && !(role === "number" && /^\d{1,2}$/.test(token.value)));

/** A guess helps when it is at least the kind of thing they ask for. A check valve is no portable generator. */
const isWorthShowing = ({ confidence, comparison: { hit, alias, verdicts } }: Found, { words }: Ask) =>
  confidence >= 30 || hit !== null || alias !== null || words.some(({ head }, k) => head && verdicts[k] === "matches") ||
  !words.some(({ head, role }, k) => (head || role === "unknown") && verdicts[k] !== "matches");

function methodOf({ hit, alias }: Comparison): MatchMethod {
  if (!hit) return alias ? "alias" : "description";
  if (hit.kind === "cross") return "cross-reference";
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
