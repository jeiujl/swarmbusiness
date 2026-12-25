import { buildSeed } from "@/data/seed";
import { defaultSettings } from "@/data/settings";
import { SHOPS } from "@/data/shops";
import { resolveActivity, type Activity } from "@/lib/resolve";
import type { CallEvent, Job, ResolvedCall, Shop, ShopSettings } from "@/lib/types";

/** A demo day, a Friday. The seeded month ends on it. */
export const TODAY = "2026-12-18";

export const [NORTHLINE, SUMMIT, REDCEDAR] = SHOPS as [Shop, Shop, Shop];

/** A shop's seeded month as every screen reads it, with some of its settings changed or not. */
export function seededMonth(shop: Shop, changes: Partial<ShopSettings> = {}): Activity {
  const settings = { ...defaultSettings(shop), ...changes };
  return resolveActivity({ shop, settings, ...buildSeed(shop, TODAY) });
}

let made = 0;

export interface CallParts {
  at?: string;
  call?: Partial<CallEvent>;
  /** Leave it out for a call that never became a job. */
  job?: Partial<Job>;
  settings?: Partial<ShopSettings>;
}

/** One missed call that was texted back and answered, or whatever the parts say. */
export function resolvedCall({
  at = "2026-12-16T19:00:00",
  call,
  job,
  settings,
}: CallParts = {}): ResolvedCall {
  const shop = NORTHLINE;
  made += 1;
  const id = `call-${made}`;
  const jobId = job ? `NL-${9000 + made}` : null;
  const event: CallEvent = {
    id,
    shopId: shop.id,
    at,
    disposition: "missed",
    caller: { firstName: "Priya", maskedNumber: "416-•••-••27", area: "East York" },
    issueId: "clogged_drain",
    urgency: "same_day",
    durationSec: 24,
    textBackSec: 8,
    replied: true,
    result: job ? "job" : "no_reply",
    jobId,
    note: "",
    source: "seed",
    scenarioId: null,
    thread: null,
    ...call,
  };
  const jobs: Job[] = job
    ? [
        {
          id: jobId ?? "",
          shopId: shop.id,
          callId: id,
          createdAt: at,
          status: "booked",
          issueId: event.issueId ?? "clogged_drain",
          urgency: event.urgency === "none" ? "routine" : event.urgency,
          customer: event.caller.firstName ?? "Priya",
          area: event.caller.area ?? "East York",
          address: null,
          slot: null,
          techId: "nl-priti",
          note: "",
          rescheduled: false,
          ownerAlerted: false,
          valueOverride: null,
          source: "seed",
          ...job,
        },
      ]
    : [];
  const { calls } = resolveActivity({
    shop,
    settings: { ...defaultSettings(shop), ...settings },
    calls: [event],
    jobs,
  });
  return calls[0] as ResolvedCall;
}

/** `count` calls like the parts, one after the other. */
export function manyCalls(count: number, parts: (index: number) => CallParts): ResolvedCall[] {
  return Array.from({ length: count }, (_, index) => resolvedCall(parts(index)));
}
