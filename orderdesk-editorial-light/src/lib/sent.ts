import { quoteStatus, reachesCustomer, seenByCustomer } from "@/lib/quotes";
import type { Quote } from "@/lib/types";

/** Approved is one thing and sent another. What counts as sent, and how long a request waited for it, is decided here. */

/** sent: the customer has it as it is now. shelf: approved, and nobody has sent it. lapsed: it ran out before anybody did. */
export type Whereabouts = "sent" | "shelf" | "lapsed";

export const whereIs = (quote: Quote, now: Date): Whereabouts =>
  seenByCustomer(quote) ? "sent" : quoteStatus(quote, now) === "expired" ? "lapsed" : "shelf";

/** How many were approved, and where they are. The last three add up to the first. */
export type SentCounts = Record<"approved" | Whereabouts, number>;

export function sentCounts(quotes: Quote[], now: Date): SentCounts {
  const counts: SentCounts = { approved: quotes.length, sent: 0, shelf: 0, lapsed: 0 };
  for (const quote of quotes) counts[whereIs(quote, now)]++;
  return counts;
}

/** How long a request waited for its quote. */
export interface Answer {
  minutes: number;
  /** False where the customer has the quote and nobody wrote down when it was sent: the minutes then run to the approval. */
  isTimed: boolean;
}

/** null while nothing has reached the customer. The first time counts, because a revision answers something else. */
export function answerTo({ receivedAt, createdAt, events }: Quote): Answer | null {
  const first = events.find(reachesCustomer);
  if (!first) return null;
  const isTimed = first.kind === "sent";
  const at = isTimed ? first.at : (events.find(({ kind }) => kind === "approved")?.at ?? createdAt);
  return { minutes: Math.max(0, (Date.parse(at) - Date.parse(receivedAt)) / 60_000), isTimed };
}
