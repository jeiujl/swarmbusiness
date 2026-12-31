/** Why quotes are lost: the choices in the dialog that asks, and what the desk summary adds up. */

interface LostReason {
  value: string;
  hint?: string;
  /** Shorter ways people put it at the start of a remark. */
  also?: string[];
  /** Words that give it away in a remark that names no reason. */
  signs: RegExp;
}

export const LOST_REASONS: LostReason[] = [
  { value: "Price", hint: "Someone else was cheaper", signs: /pric|cheap|\bcost|\bbeat\b|lower|for less|\d%|\$\d|too (?:high|much|expensive|steep)|over (?:our|my|the) budget|afford/i },
  { value: "Too slow", hint: "Someone else answered first", signs: /slow|first|too l(?:ate|ong)|faster|quicker|waited/i },
  {
    value: "Did not have it",
    hint: "Short, late, or not in our catalog",
    also: ["Stock"],
    signs: /stock|same day|lead time|deliver|backorder|in time|were out|on (?:the|one|his|her|their) truck/i,
  },
  {
    value: "Job cancelled or on hold",
    also: ["Job cancelled", "On hold"],
    signs: /cancel|on hold|postpon|pushed|fell through|called off|lost the (?:job|bid|project)|get the job|\bdead\b|got pulled/i,
  },
  { value: "No answer", signs: /no answer|no reply|never|quiet/i },
];

export const OTHER_REASON = "Another reason";

/** "Price: 4% over", "Price. He took the list across town" */
const NAMED_FIRST = /^([^.:]+)(?:[.:]\s*|$)([\s\S]*)$/;

/** True of nearly every lost quote, so it is not a reason. What comes after it may be. */
const GIVEN = /^bought (?:it )?elsewhere[.:,]\s+(?=\S)/i;

/** Splits a remark into the reason it names and their words, and sorts remarks that name none. */
export function lostBecause(note: string | undefined): { reason: string; words: string } {
  const text = note?.trim().replace(GIVEN, "") ?? "";
  const [, first, rest] = NAMED_FIRST.exec(text) ?? ["", "", ""];
  const named = LOST_REASONS.find(({ value, also = [] }) => [value, ...also].includes(first));
  if (named) return { reason: named.value, words: rest };
  if (first === OTHER_REASON) return { reason: OTHER_REASON, words: rest };
  return { reason: LOST_REASONS.find(({ signs }) => signs.test(text))?.value ?? OTHER_REASON, words: text };
}
