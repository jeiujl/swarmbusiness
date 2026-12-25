import type { Channel, ExpectedOrder } from "@/lib/types";

/**
 * Requests the engine has never been tuned on, with their answer key.
 *
 * `npm run eval` prints totals only for this set, so that its scores stay an
 * honest guess at how the engine does on mail nobody here has seen. If you work
 * on src/lib/engine, please do not read past this comment.
 */
export interface HeldOutRequest {
  id: string;
  channel: Channel;
  from: { name: string; email: string };
  /** Null when the sender is not an account we know. */
  customerId: string | null;
  subject: string;
  /** Local time it arrived. A real date, so "Thursday" has one right answer. */
  received: string;
  body: string;
  expected: ExpectedOrder;
}

export const HELD_OUT: HeldOutRequest[] = [];
