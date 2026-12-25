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
  const numbered = taker.tokens.some((token) => token.kind === "number");
  const states = (token: Token) => [...stated(token).keys()].some((name) => own.has(name));
  const lent = giver.ask.words.filter(({ token, role }) => {
    switch (role) {
      case "noun":
        return !taker.ask.hasNoun;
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
  return [...new Set(lent.map(({ token }) => token))];
}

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

/** Whether a piece has enough of its own to borrow the rest. */
function mayBorrow(piece: Piece): boolean {
  const { number, noun, detail, figure, strange } = evidenceOf(piece);
  if (piece.ask.parts.length > 0 || piece.answer.quality >= (figure ? CLEAR : CLEAR_WITHOUT_FIGURE)) return false;
  if (number) return false;
  return noun ? detail || countedBy(piece) > 0 : detail && strange.length === 0;
}

function loansFor(piece: Piece, { colon, heading, beside, above }: Neighbours): Loan[] {
  const loans = [
    ...loanFrom(colon, piece, "the words before the colon", TRUST.heading),
    ...loanFrom(heading, piece, "the heading", TRUST.heading),
    ...beside.flatMap((other) => loanFrom(other, piece, "the same sentence", TRUST.sentence)),
  ];
  if (countedBy(piece) === 0) return loans;
  const nouns = piece.answer.match?.item.nouns ?? piece.answer.others[0]?.item.nouns ?? new Set<string>();
  const alike = above.findLast((other) => [...(other.answer.match?.item.nouns ?? [])].some((noun) => nouns.has(noun)));
  const last = above.at(-1);
  return [...loans, ...(alike === last ? [] : loanFrom(alike, piece, "a line above", TRUST.above)), ...loanFrom(last, piece, "the line above", TRUST.above)];
}

/** The piece, completed with the words that make the most sense of it. */
export function completed(piece: Piece, around: Neighbours, weigher: Weigher, prose: boolean): Piece {
  if (!mayBorrow(piece)) return piece;
  const sense = (one: Piece) => one.answer.quality * (one.loan?.trust ?? 1);
  let best = piece;
  for (const loan of loansFor(piece, around)) {
    const helped = weigher.weigh(piece.ranges, piece.price, { loan, prose });
    if (helped.answer.match && sense(helped) > sense(best) + BETTER) best = helped;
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
  if (!heading || !mayBorrow(piece)) return piece;
  const [loan] = loanFrom(heading, piece, "the heading", TRUST.heading);
  if (!loan) return piece;
  const helped = weigher.weigh(piece.ranges, piece.price, { reading: piece.reading, loan });
  return helped.answer.quality > piece.answer.quality + BETTER ? helped : piece;
}
