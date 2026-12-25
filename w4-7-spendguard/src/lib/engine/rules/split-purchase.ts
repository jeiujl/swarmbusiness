import { addMs, HOUR } from "@/lib/time";
import type { Cents, CheckEvidence, HistoryEntry, PolicyRules } from "@/lib/types";
import { type Check, notApplicable, off, pass, trigger } from "../check";
import type { Facts } from "../facts";
import { isLive } from "../history";
import { reviewLimit } from "../limit";
import * as words from "../words/split";

const TWO_PIECES = 45;
const MORE_PIECES = 55;

/** Anything smaller than this share of the limit is an ordinary extra, not a piece. */
const SMALLEST_PIECE = 0.1;

export type SplitEvidence = Extract<CheckEvidence, { kind: "split" }>;

export function splitPurchase(facts: Facts, rules: PolicyRules): Check {
  const rule = rules.splitPurchase;
  if (!rule.enabled) return off("splitPurchase");
  const limit = reviewLimit(rules, facts.agent);
  if (!limit) return notApplicable("splitPurchase", words.noLimit);

  // "Under the limit" means the limit the agent was working to. Otherwise lowering the limit in a draft would push
  // earlier pieces over it, and a stricter policy would wave through a split that the live one catches.
  const underCents = Math.max(limit.cents, facts.limitFacedCents);
  if (facts.usdCents > underCents) return notApplicable("splitPurchase", words.overOnItsOwn);

  const earlier = earlierPieces(facts, rule.windowHours, { from: limit.cents * SMALLEST_PIECE, to: underCents });
  if (earlier.length === 0) return pass("splitPurchase", words.nothingRelated(facts, rule.windowHours));

  const evidence = describe(facts, earlier, limit.cents);
  if (evidence.totalCents <= limit.cents) {
    return pass("splitPurchase", words.withinLimitTogether(evidence, rule.windowHours), evidence);
  }
  const risk = evidence.pieces.length === 2 ? TWO_PIECES : MORE_PIECES;
  return trigger("splitPurchase", rule.action, risk, words.split(facts, earlier, evidence, limit), evidence);
}

/** This agent's recent orders from the same vendor or for the same item, oldest first. */
function earlierPieces({ request, history }: Facts, windowHours: number, size: { from: Cents; to: Cents }): HistoryEntry[] {
  const windowStart = addMs(request.submittedAt, -windowHours * HOUR);
  const isPiece = (entry: HistoryEntry) =>
    entry.request.agentId === request.agentId &&
    entry.request.submittedAt >= windowStart &&
    entry.usdCents >= size.from &&
    entry.usdCents <= size.to &&
    isLive(entry);
  const otherVendors = history.sameItem.filter((entry) => entry.request.vendorId !== request.vendorId);
  return [...history.sameVendor, ...otherVendors]
    .filter(isPiece)
    .sort((a, b) => Date.parse(a.request.submittedAt) - Date.parse(b.request.submittedAt));
}

function describe({ request, usdCents }: Facts, earlier: HistoryEntry[], limitCents: Cents): SplitEvidence {
  const pieces = [...earlier, { request, usdCents }].map((piece) => ({
    requestId: piece.request.id,
    at: piece.request.submittedAt,
    item: piece.request.item,
    usdCents: piece.usdCents,
  }));
  return {
    kind: "split",
    pieces,
    totalCents: pieces.reduce((total, piece) => total + piece.usdCents, 0),
    limitCents,
    hoursSpan: Math.round(((Date.parse(request.submittedAt) - Date.parse(pieces[0].at)) / HOUR) * 10) / 10,
  };
}
