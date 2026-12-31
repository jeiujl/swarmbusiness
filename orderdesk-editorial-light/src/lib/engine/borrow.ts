import { isMeasure } from "@/lib/engine/amounts";
import { countedBy, evidenceOf } from "@/lib/engine/asking";
import type { Loan, Piece, Weigher } from "@/lib/engine/pieces";
import type { Token } from "@/lib/engine/tokens";
import { stated } from "@/lib/engine/traits";

/**
 * Fills in what a line leaves out from the words around it: the size in "10 3/4
 * EMT connectors and 10 couplings", the breaker in "12 QO120 and 4 two pole 30s".
 * Only a line that says something itself may borrow. The rest is chatter.
 */

/** Good enough to stand without help from its neighbours. */
const CLEAR = 80;
/** "Straight connectors" fits one we have, and more likely lacks its size. */
const CLEAR_WITHOUT_FIGURE = 90;
/** How much of our certainty is left after taking words from there. Only a heading leaves a line nearly sure. */
const TRUST = { heading: 0.97, sentence: 0.91, above: 0.88 };
/** Borrowing has to make this much more sense than going without. */
const BETTER = 8;
/** This sure of an item, a line under a heading is that item: "1/2 90s" under "Copper fittings" are the copper ones. */
const PLAINLY = 90;

export interface Neighbours {
  /** The words before the colon, and what the rows stand under. */
  colon: Piece | null;
  heading: Piece | null;
  /** The pieces before and after it in the same sentence. */
  beside: Piece[];
  /** The lines so far, the last one last. */
  above: Piece[];
}

/** Attributes some words state. */
const statedBy = (tokens: Token[]) => new Set(tokens.flatMap((token) => [...stated(token).keys()]));

/**
 * What one piece says that another leaves out: "10 couplings" after "10 3/4 emt
 * connectors" lacks the 3/4 and the EMT, and has a noun of its own.
 */
function wordsOf(giver: Piece, taker: Piece): Token[] {
  const own = statedBy(taker.tokens);
  // The 90 of "6 90s" is a bend, and the size is still missing.
  const numbered = taker.tokens.some((token) => token.kind === "number" && !token.means.includes("elbow"));
  const inSticks = taker.reading.unit === "STICK";
  const states = (token: Token) => [...stated(token).keys()].some((name) => own.has(name));
  const lent = giver.ask.words.filter(({ token, role }) => {
    switch (role) {
      case "noun":
        return !taker.ask.hasNoun && !inSticks;
      case "feature":
        return !taker.tokens.some((other) => other.means.some((m) => token.means.includes(m)));
      case "brand":
        return !taker.tokens.some((other) => other.kind === "brand");
      case "fact":
        return !states(token);
      case "number":
        return !numbered && !states(token);
      default:
        return false;
    }
  });
  const tokens = [...new Set(lent.map(({ token }) => token))];
  // "40 sticks of 1/2" under EMT fittings is the pipe, whatever the rows above it are.
  const [first] = giver.tokens;
  return inSticks && !taker.ask.hasNoun && tokens.length > 0 ? [...tokens, { ...first, kind: "word", means: SOLD_IN_STICKS, value: "", hits: [], n: NaN }] : tokens;
}

const SOLD_IN_STICKS = ["conduit", "pipe", "threadedrod", "strut"];
const CARRIED = ["family", "material", "stranding"] as const;

/** What an item we already know says about the ones around it: "4 QO120 and 2 30 amps". */
function traitsOf(giver: Piece, taker: Piece): Token[] {
  const item = giver.answer.match?.item;
  const [first] = giver.tokens;
  if (!item || !first) return [];
  const own = statedBy(taker.tokens);
  const make = (kind: Token["kind"], means: string[]): Token => ({ ...first, kind, means, value: "", hits: [], n: NaN });
  const facts = CARRIED.flatMap((name) => {
    const value = item.sku.attrs[name];
    return value && !own.has(name) ? [make("fact", [`@${name}=${value}`])] : [];
  });
  return [...facts, ...(taker.ask.hasNoun ? [] : [make("word", [...item.nouns])])];
}

const loanFrom = (giver: Piece | null | undefined, taker: Piece, from: string, trust: number): Loan[] => {
  if (!giver) return [];
  const tokens = giver.ask.parts.length > 0 ? traitsOf(giver, taker) : wordsOf(giver, taker);
  return tokens.length > 0 ? [{ tokens, from, trust }] : [];
};

/** Whether a piece says something of its own that other words could complete. */
function isOpen(piece: Piece): boolean {
  const { number, noun, detail, strange } = evidenceOf(piece);
  if (piece.ask.parts.length > 0 || number) return false;
  return noun ? detail || countedBy(piece) > 0 : detail && strange.length === 0;
}

/** Whether it needs them, too. */
const mayBorrow = (piece: Piece): boolean => isOpen(piece) && piece.answer.quality < (evidenceOf(piece).figure ? CLEAR : CLEAR_WITHOUT_FIGURE);

/** What a heading makes of a line that has an answer without it: another item, or the same one for sure. */
function meantBy(piece: Piece, loans: Loan[], weigh: (loan: Loan) => Piece): Piece | null {
  const own = piece.answer.match;
  if (!own || !isOpen(piece)) return null;
  for (const loan of loans) {
    const helped = weigh(loan);
    const { match } = helped.answer;
    if (!match || match.confidence * loan.trust < PLAINLY || match.confidence < own.confidence) continue;
    if (match.item !== own.item || own.confidence < PLAINLY) return helped;
  }
  return null;
}

/** "300 connectors, 4 reels black": what comes on a reel has nothing to do with what is counted by the piece. */
const isOtherGoods = (one: Piece, other: Piece): boolean => {
  const [a, b] = [one, other].map(({ reading }) => (reading.qty === null || (reading.unit && isMeasure(reading.unit)) ? null : reading.unit === "RL"));
  return a !== null && b !== null && a !== b;
};

function loansFor(piece: Piece, { beside, above }: Neighbours): Loan[] {
  const loans = beside.filter((other) => !isOtherGoods(piece, other)).flatMap((other) => loanFrom(other, piece, "the same sentence", TRUST.sentence));
  if (countedBy(piece) === 0) return loans;
  const nouns = piece.answer.match?.item.nouns ?? piece.answer.others[0]?.item.nouns ?? new Set<string>();
  const alike = above.findLast((other) => [...(other.answer.match?.item.nouns ?? [])].some((noun) => nouns.has(noun)));
  const last = above.at(-1);
  return [...loans, ...(alike === last ? [] : loanFrom(alike, piece, "a line above", TRUST.above)), ...loanFrom(last, piece, "the line above", TRUST.above)];
}

/**
 * Whether what they wrote themselves has any part in the answer. Lent a cable,
 * "3 ton goodman condenser" finds one, and nothing they said is true of it.
 */
const hasPart = ({ ask, answer }: Piece): boolean =>
  answer.match !== null && ask.words.some(({ lent, role }, k) => !lent && role !== "support" && /^(?:matches|covers)$/.test(answer.match!.comparison.verdicts[k]));

/** The piece, completed with the words that make the most sense of it. */
export function completed(piece: Piece, around: Neighbours, weigher: Weigher, prose: boolean): Piece {
  const under = [...loanFrom(around.colon, piece, "the words before the colon", TRUST.heading), ...loanFrom(around.heading, piece, "the heading", TRUST.heading)];
  const meant = meantBy(piece, under, (loan) => weigher.weigh(piece.ranges, piece.price, { loan, prose }));
  if (meant) return meant;
  if (!mayBorrow(piece)) return piece;
  const sense = (one: Piece) => one.answer.quality * (one.loan?.trust ?? 1);
  let best = piece;
  for (const loan of [...under, ...loansFor(piece, around)]) {
    const helped = weigher.weigh(piece.ranges, piece.price, { loan, prose });
    if (hasPart(helped) && sense(helped) > sense(best) + BETTER) best = helped;
  }
  if (piece.ask.hasNoun) return best;
  // "12 QO120 and 4 two pole 30s": the same breaker in another size.
  for (const { answer } of [...around.beside, ...around.above.slice(-1)]) {
    const sister = answer.match && weigher.like(piece, answer.match.item);
    if (!sister) continue;
    const lent = { ...sister, loan: { tokens: [], from: "the item before it", trust: TRUST.sentence } };
    if (sense(lent) > sense(best) + BETTER) best = lent;
  }
  return best;
}

/** A row of a table takes what it lacks from the heading over it. */
export function underHeading(piece: Piece, heading: Piece | null, weigher: Weigher): Piece {
  const [loan] = loanFrom(heading, piece, "the heading", TRUST.heading);
  if (!loan) return piece;
  const weigh = (lent: Loan) => weigher.weigh(piece.ranges, piece.price, { reading: piece.reading, loan: lent });
  const meant = meantBy(piece, [loan], weigh);
  if (meant || !mayBorrow(piece)) return meant ?? piece;
  const helped = weigh(loan);
  return helped.answer.quality > piece.answer.quality + BETTER ? helped : piece;
}
