import { daysBetween } from "@/lib/format";
import type {
  Book,
  ConfidenceBand,
  EngineInput,
  EngineResult,
  ExpectedLine,
  ExpectedOrder,
  OrderLine,
  Span,
} from "@/lib/types";

/**
 * Compares what the engine returned with an answer key written by hand.
 * Pure, so the instrument itself can be tested (tests/unit/eval.test.ts).
 */

/** One request to score, whichever set it comes from. */
export interface Case {
  id: string;
  /** "email", "scan", "text": for the report only. */
  kind: string;
  input: EngineInput;
  /** The account a person would say this came from. */
  customerId: string | null;
  expected: ExpectedOrder;
}

/**
 * first: the engine's match is right. listed: it is among the alternatives.
 * wrong: neither. untested: the right item is not in the catalog yet.
 */
export type Verdict = "first" | "listed" | "wrong" | "untested";

export interface LineScore {
  expected: ExpectedLine;
  /** The engine's line for the same words, or null when it was missed. */
  got: OrderLine | null;
  item: Verdict;
  /** Null when there is nothing to compare. */
  qty: boolean | null;
  price: boolean | null;
}

export type HeaderField = "account" | "po" | "rush" | "needBy" | "noSubs";
export const HEADER_FIELDS: HeaderField[] = ["account", "po", "rush", "needBy", "noSubs"];

export interface HeaderScore {
  want: string | null;
  got: string | null;
  right: boolean;
}

export interface CaseScore {
  id: string;
  kind: string;
  lines: LineScore[];
  /** Engine lines that answer to nothing in the key. */
  extra: OrderLine[];
  header: Record<HeaderField, HeaderScore>;
  /** Expected words that are not in the text: a mistake in the key, not in the engine. */
  notInText: string[];
  ms: number;
}

/* ------------------------------------------------------------------ */
/* Pairing expected lines with engine lines                            */
/* ------------------------------------------------------------------ */

const size = (s: Span) => s.end - s.start;
const overlap = (a: Span, b: Span) => Math.max(0, Math.min(a.end, b.end) - Math.max(a.start, b.start));
const isWordChar = (ch: string | undefined) => ch != null && /[A-Za-z0-9]/.test(ch);

/** The next free spot for some words, preferring one that does not start inside a longer word. */
function find(body: string, words: string, from: number, taken: Set<number>): number {
  let fallback = -1;
  for (let at = body.indexOf(words, from); at >= 0; at = body.indexOf(words, at + 1)) {
    if (taken.has(at)) continue;
    const cut = isWordChar(body[at - 1]) && isWordChar(words[0]);
    if (!cut) return at;
    if (fallback < 0) fallback = at;
  }
  return fallback;
}

/** Where each expected line sits in the text. The key lists repeats in document order. */
export function locate(body: string, lines: ExpectedLine[]): (Span | null)[] {
  const taken = new Set<number>();
  let cursor = 0;
  return lines.map(({ text }) => {
    const ahead = find(body, text, cursor, taken);
    const at = ahead >= 0 ? ahead : find(body, text, 0, taken);
    if (at < 0) return null;
    taken.add(at);
    cursor = at + text.length;
    return { start: at, end: cursor };
  });
}

/**
 * How firmly an engine line sits on some words of the document. The quantity
 * and item words count most, because two lines read from one row share the row.
 */
function strength(span: Span, line: OrderLine): number {
  const words = line.source.parts.filter((p) => p.kind === "item" || p.kind === "qty");
  const onWords = words.reduce((sum, part) => sum + overlap(span, part), 0);
  const onLine = overlap(span, line.source);
  const enough =
    words.length > 0 ? onWords > 0 : onLine * 3 >= Math.min(size(span), size(line.source));
  return enough ? onWords * 4 + onLine : 0;
}

const accepts = (expected: ExpectedLine): string[] => [
  ...(expected.skuId ? [expected.skuId] : []),
  ...(expected.alsoAcceptable ?? []),
];

/** Pairs each expected line with at most one engine line, strongest overlap first. */
export function pair(
  spans: (Span | null)[],
  expected: ExpectedLine[],
  lines: OrderLine[],
): (OrderLine | null)[] {
  const options = spans.flatMap((span, e) => {
    if (!span) return [];
    const right = accepts(expected[e]);
    return lines.flatMap((line, l) => {
      const score = strength(span, line);
      // The right item settles a tie between lines that sit on the same words.
      const tie = right.includes(line.match?.skuId ?? "") ? 0.5 : 0;
      return score > 0 ? [{ e, l, score: score + tie }] : [];
    });
  });
  const result: (OrderLine | null)[] = spans.map(() => null);
  const used = new Set<number>();
  for (const { e, l } of options.sort((a, b) => b.score - a.score || a.l - b.l)) {
    if (result[e] || used.has(l)) continue;
    result[e] = lines[l];
    used.add(l);
  }
  return result;
}

/* ------------------------------------------------------------------ */
/* Marking                                                             */
/* ------------------------------------------------------------------ */

const matchOf = (line: OrderLine) => (line.band === "none" ? null : line.match);

function itemVerdict(expected: ExpectedLine, got: OrderLine | null, known: (id: string) => boolean): Verdict {
  const right = accepts(expected);
  if (right.length > 0 && !right.some(known)) return "untested";
  if (!got) return "wrong";
  const match = matchOf(got);
  if (match ? right.includes(match.skuId) : expected.skuId === null) return "first";
  return got.alternatives.some((c) => right.includes(c.skuId)) ? "listed" : "wrong";
}

const sameMoney = (a: number, b: number) => Math.abs(a - b) < 0.0051;

function scoreLine(expected: ExpectedLine, got: OrderLine | null, known: (id: string) => boolean): LineScore {
  const item = itemVerdict(expected, got, known);
  if (item === "untested") return { expected, got, item, qty: null, price: null };
  const { requestedPrice: want } = expected;
  const named = got?.requestedPrice ?? null;
  return {
    expected,
    got,
    item,
    qty: got ? got.qty === expected.qty : false,
    price: want == null ? (named == null ? null : false) : named != null && sameMoney(want, named),
  };
}

/** "P.O. # 4417-B" and "4417-B" are the same number. */
export const barePo = (po: string) =>
  po
    .toUpperCase()
    .replace(/^\s*(P\.?\s?O\.?|PURCHASE ORDER)\b\s*(NO\.?|NUMBER|NUM\.?)?\s*[:#-]*\s*/, "")
    .replace(/[^A-Z0-9]/g, "");

function scoreHeader({ input, customerId, expected }: Case, { header }: EngineResult) {
  const field = (want: string | null, got: string | null, same = want === got): HeaderScore => ({
    want,
    got,
    right: same,
  });
  const po = header.po?.value ?? null;
  const days = header.needBy ? String(daysBetween(input.receivedAt, header.needBy.value)) : null;
  return {
    account: field(customerId, header.customerId),
    po: field(
      expected.po ?? null,
      po,
      expected.po && po ? barePo(expected.po) === barePo(po) : !expected.po && !po,
    ),
    rush: field(expected.rush ? "rush" : null, header.rush ? "rush" : null),
    needBy: field(expected.needByDays == null ? null : String(expected.needByDays), days),
    noSubs: field(expected.noSubs ? "no subs" : null, header.noSubs ? "no subs" : null),
  };
}

export function scoreCase(c: Case, result: EngineResult, ms: number, book: Book): CaseScore {
  const ids = new Set(book.skus.map((sku) => sku.id));
  const spans = locate(c.input.text, c.expected.lines);
  // What they took back is shown to a person and not ordered.
  const read = result.lines.filter(({ leftOff }) => !leftOff);
  const paired = pair(spans, c.expected.lines, read);
  const lines = c.expected.lines.map((line, i) => scoreLine(line, paired[i], (id) => ids.has(id)));
  return {
    id: c.id,
    kind: c.kind,
    lines,
    extra: read.filter((line) => !paired.includes(line)),
    header: scoreHeader(c, result),
    notInText: c.expected.lines.filter((_, i) => !spans[i]).map((line) => line.text),
    ms,
  };
}

/* ------------------------------------------------------------------ */
/* Totals                                                              */
/* ------------------------------------------------------------------ */

export interface Ratio {
  right: number;
  of: number;
}

export interface Summary {
  requests: number;
  /** Of the lines a person would read, how many the engine read. */
  found: Ratio;
  /** Of the lines the engine returned, how many answer to nothing. One it strikes through as taken back is none of them, and counts as missed where they did want it. */
  falseLines: Ratio;
  /** Item, list and quantity count a missed line as wrong. */
  item: Ratio;
  listed: Ratio;
  qty: Ratio;
  price: Ratio;
  /** Prices the engine reports on lines where nobody named one. */
  inventedPrices: number;
  header: Record<HeaderField, { stated: Ratio; invented: number }>;
  bands: Record<ConfidenceBand, Ratio>;
  /** Lines returned that are wrong or invented while nothing on screen asks anybody to look. */
  silent: Ratio;
  /** Lines only the contractor can settle, by what the engine did with them. */
  ambiguous: { stopped: number; glance: number; waved: number };
  untested: number;
}

const isWrong = ({ item, qty }: LineScore) => item === "wrong" || item === "listed" || qty === false;

/** A line the engine was sure about and got wrong, by its item or by its count. */
export const confidentlyWrong = (line: LineScore) => line.got?.band === "high" && isWrong(line);

/** Nothing on screen asks anybody to look at the line. A note in passing does not count. */
const isQuiet = ({ band, issues }: OrderLine) => band === "high" && issues.every(({ severity }) => severity === "info");

/** Wrong with nothing to say so: the worst thing this product can do. */
export function silentMistakes({ lines, extra }: CaseScore): { misread: LineScore[]; invented: OrderLine[] } {
  return {
    misread: lines.filter((line) => line.got !== null && isQuiet(line.got) && isWrong(line)),
    invented: extra.filter(isQuiet),
  };
}

const ratio = <T>(items: T[], right: (item: T) => boolean): Ratio => ({
  right: items.filter(right).length,
  of: items.length,
});

export function summarise(scores: CaseScore[]): Summary {
  const lines = scores.flatMap((s) => s.lines);
  const tested = lines.filter((l) => l.item !== "untested");
  const extra = scores.reduce((sum, s) => sum + s.extra.length, 0);
  const found = ratio(lines, (l) => l.got != null);
  const silent = scores.map(silentMistakes).reduce((sum, { misread, invented }) => sum + misread.length + invented.length, 0);
  const priced = tested.filter((l) => l.expected.requestedPrice != null);
  const unclear = tested.filter((l) => l.got && l.expected.traits?.includes("ambiguous"));
  const band = (id: ConfidenceBand) =>
    ratio(tested.filter((l) => l.got?.band === id), (l) => l.item === "first");

  return {
    requests: scores.length,
    found,
    falseLines: { right: extra, of: found.right + extra },
    item: ratio(tested, (l) => l.item === "first"),
    listed: ratio(tested, (l) => l.item === "first" || l.item === "listed"),
    qty: ratio(tested, (l) => l.qty === true),
    price: ratio(priced, (l) => l.price === true),
    inventedPrices: tested.filter((l) => l.expected.requestedPrice == null && l.price === false).length,
    header: Object.fromEntries(
      HEADER_FIELDS.map((id) => {
        const all = scores.map((s) => s.header[id]);
        return [
          id,
          {
            stated: ratio(all.filter((h) => h.want != null), (h) => h.right),
            invented: all.filter((h) => h.want == null && h.got != null).length,
          },
        ];
      }),
    ) as Summary["header"],
    bands: { high: band("high"), check: band("check"), low: band("low"), none: band("none") },
    silent: { right: silent, of: found.right + extra },
    ambiguous: {
      stopped: unclear.filter((l) => l.got!.band === "low" || l.got!.band === "none").length,
      glance: unclear.filter((l) => l.got!.band === "check").length,
      waved: unclear.filter((l) => l.got!.band === "high").length,
    },
    untested: lines.length - tested.length,
  };
}

/* ------------------------------------------------------------------ */
/* Targets                                                             */
/* ------------------------------------------------------------------ */

export interface Target {
  label: string;
  ratio: (summary: Summary) => Ratio;
  /** As a fraction. */
  limit: number;
  /** at-least for shares that should be high, under for shares that should be low, none for what must never happen. */
  rule: "at-least" | "under" | "none";
}

export const share = ({ right, of }: Ratio, empty = 1) => (of > 0 ? right / of : empty);

export const TARGETS: Target[] = [
  { label: "Lines found", ratio: (s) => s.found, limit: 0.97, rule: "at-least" },
  { label: "False lines", ratio: (s) => s.falseLines, limit: 0.02, rule: "under" },
  { label: "Right item first", ratio: (s) => s.item, limit: 0.95, rule: "at-least" },
  { label: "Right quantity", ratio: (s) => s.qty, limit: 0.97, rule: "at-least" },
  { label: "Right when confidence is 90 or more", ratio: (s) => s.bands.high, limit: 0.98, rule: "at-least" },
  { label: "Wrong with nothing on screen to say so", ratio: (s) => s.silent, limit: 0, rule: "none" },
];

export function meets(target: Target, summary: Summary): boolean {
  const got = target.ratio(summary);
  switch (target.rule) {
    case "at-least":
      return share(got) >= target.limit;
    case "under":
      return share(got, 0) < target.limit;
    case "none":
      return got.right === 0;
  }
}
