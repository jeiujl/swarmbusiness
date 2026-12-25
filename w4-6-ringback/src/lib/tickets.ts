import { isMissed } from "./metrics";
import { UNKNOWN_CUSTOMER, UNKNOWN_ISSUE } from "./resolve";
import type { CallEvent, Job, LocalIso, ResolvedCall, Shop } from "./types";

/*
 * Tickets opened by hand. A caller who never wrote back, or whose phone cannot take a text, has no job
 * on the board. When somebody decides to ring them, a ticket is where that work goes.
 */

/** Hand-opened tickets start at the next full thousand: NL-5001 beside NL-4130. */
const SERIES = 1000;

const numberOf = (id: string, prefix: string) =>
  id.startsWith(prefix) ? Number(id.slice(prefix.length)) : NaN;

/**
 * Whether ringing this caller makes sense and nobody has a ticket for it yet. Whoever answered the phone
 * already dealt with an answered call, a wrong number does not want a plumber, and STOP means stop.
 */
export function canOpenTicket(call: ResolvedCall): boolean {
  return isMissed(call) && call.job === null && call.result === "no_reply";
}

function nextTicketId(shop: Shop, jobs: readonly Pick<Job, "id" | "source">[]): string {
  const prefix = `${shop.code}-`;
  const numbers = (byHand: boolean) =>
    jobs
      .filter(({ source }) => (source === "by_hand") === byHand)
      .map(({ id }) => numberOf(id, prefix))
      .filter(Number.isInteger);
  const start = (Math.floor(Math.max(0, ...numbers(false)) / SERIES) + 1) * SERIES + 1;
  return `${prefix}${Math.max(start, ...numbers(true).map((number) => number + 1))}`;
}

/** A blank ticket for a caller who has none, waiting for somebody to ring them. */
export function ticketFor(
  call: CallEvent,
  { shop, jobs, now }: { shop: Shop; jobs: readonly Job[]; now: LocalIso },
): Job {
  return {
    id: nextTicketId(shop, jobs),
    shopId: shop.id,
    callId: call.id,
    createdAt: now,
    status: "needs_callback",
    issueId: call.issueId ?? UNKNOWN_ISSUE,
    urgency: call.urgency === "none" ? "same_day" : call.urgency,
    customer: call.caller.firstName ?? UNKNOWN_CUSTOMER,
    area: call.caller.area ?? "",
    address: null,
    slot: null,
    techId: null,
    note: call.note,
    rescheduled: false,
    ownerAlerted: false,
    valueOverride: null,
    source: "by_hand",
  };
}

/** Links each hand-opened ticket to its call. A ticket whose call is gone, or has a job, is left out. */
export function withTickets(
  calls: readonly CallEvent[],
  tickets: readonly Job[],
): { calls: CallEvent[]; jobs: Job[] } {
  const byCall = new Map(tickets.map((ticket) => [ticket.callId, ticket]));
  const jobs: Job[] = [];
  const linked = calls.map((call): CallEvent => {
    const ticket = call.jobId === null ? byCall.get(call.id) : undefined;
    if (!ticket) return call;
    jobs.push(ticket);
    return { ...call, result: "job", jobId: ticket.id };
  });
  return { calls: linked, jobs };
}
