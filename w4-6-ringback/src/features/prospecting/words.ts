import { count, plural } from "@/lib/format";
import { TEST_RESULT_LABEL, TRADE_LABEL, type LampTone } from "@/lib/labels";
import type { ProspectOrder } from "@/lib/prospects";
import type { Prospect, ProspectStage, TestCall, TestCallResult } from "@/lib/types";

/** Red for a phone nobody picked up, amber for a machine, green for a person. */
export const TEST_RESULT_LAMP: Record<TestCallResult, LampTone> = {
  no_answer: "red",
  voicemail: "amber",
  answered: "green",
};

/** "Voicemail, 2 rings" */
export const sayResult = ({ result, rings }: TestCall): string =>
  `${TEST_RESULT_LABEL[result]}, ${plural(rings, "ring")}`;

/** "4.5 stars". A whole number keeps its zero, so ratings line up. */
export const sayRating = (rating: number): string => `${rating.toFixed(1)} stars`;

/** "Restoration in Red Hill, 229 reviews at 4.5 stars" */
export const sayShop = ({ trade, area, reviewCount, rating }: Prospect): string =>
  `${TRADE_LABEL[trade]} in ${area}, ${plural(reviewCount, "review")} at ${sayRating(rating)}`;

/** Confirms a new stage, in the words of the button that was pressed. */
export const STAGE_SAVED: Record<ProspectStage, string> = {
  to_contact: "is back on the list to contact",
  contacted: "marked as contacted",
  demo_booked: "marked as demo booked",
  not_a_fit: "marked as not a fit",
};

const ORDER_WORDS: Record<ProspectOrder, Record<"asc" | "desc", string>> = {
  score: { desc: "best one to call first", asc: "best one to call last" },
  reviews: { desc: "most reviews first", asc: "fewest reviews first" },
  last_call: { desc: "latest test call first", asc: "oldest test call first" },
};

/** "30 shops, best one to call first.", "6 of 30 match." Short, because a phone shows two buttons after it. */
export function describeList(
  shown: number,
  total: number,
  filtered: boolean,
  order: { column: ProspectOrder; direction: "asc" | "desc" },
): string {
  if (!filtered) return `${plural(total, "shop")}, ${ORDER_WORDS[order.column][order.direction]}.`;
  if (shown === 0) return `None of the ${count(total)} match.`;
  return `${count(shown)} of ${count(total)} ${shown === 1 ? "matches" : "match"}.`;
}
