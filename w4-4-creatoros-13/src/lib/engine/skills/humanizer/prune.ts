import { change, type Draft } from "./draft";
import { TIDY, capitalAt } from "./mend";
import { mendParts, settleReveals, tryInstead } from "./part-sentences";
import { isCut } from "./touched";
import { dropEmpty } from "./whole-sentences";

/** Cutting one thing can leave another with nothing to lean on, so it takes a few rounds. */
const MOST_ROUNDS = 4;

const JOINS_ON = /^\s*(?:but|and|so|plus|also|yet|then|still|however|instead|otherwise|because of this|that's why),? (?=\p{L})/iu;

/** A draft that lost its first lines shouldn't open on "But". */
function freshStart(draft: Draft): Draft {
  const lead = JOINS_ON.exec(draft.text)?.[0];
  const opening = draft.touches.find((touch) => touch.start === 0 && isCut(touch));
  if (!lead || !opening) return draft;
  const { flagIds } = opening;
  return change(draft, [{ start: 0, end: lead.length, text: "", flagIds, ...TIDY }, capitalAt(draft.text, lead.length, flagIds)]);
}

/**
 * Decides what is left worth saying. A sentence that only carried the stock
 * phrase goes. A sentence with something in it loses the empty end and keeps
 * the rest. Sentences without a flag are never touched.
 */
export function prune(draft: Draft): Draft {
  let current = tryInstead(settleReveals(draft));
  for (let round = 0; round < MOST_ROUNDS; round++) {
    const next = mendParts(dropEmpty(current));
    if (next.text === current.text) break;
    current = next;
  }
  return freshStart(current);
}
