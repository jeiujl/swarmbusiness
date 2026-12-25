import { addMs, fromLocal, HOUR, localParts, MINUTE, type LocalParts } from "@/lib/time";
import type { Iso, PurchaseRequest } from "@/lib/types";
import type { IncomingEntry, PurchaseEntry } from "./entry";

/** Agents work a normal day. Anything scripted for the working day waits for the next one if it would land outside. */
const DAY_STARTS_AT = 8 * 60;
const DAY_ENDS_AT = 17 * 60 + 45;

/**
 * When a scripted request arrives, given the demo clock. A purchase meant for the working day never lands in the
 * evening or on a weekend, so every scenario gives the same decision in whatever order it is played.
 */
export function arrivalTime(clock: Iso, entry: Pick<IncomingEntry, "minutes" | "localTime">, gap = entry.minutes): Iso {
  const earliest = addMs(clock, gap * MINUTE);
  if (entry.localTime) return nextTimeOfDay(earliest, entry.localTime);

  const local = localParts(earliest);
  const minutes = local.hour * 60 + local.minute;
  if (isWeekday(local) && minutes >= DAY_STARTS_AT && minutes <= DAY_ENDS_AT) return earliest;

  // Before opening on a weekday the same day still counts; otherwise move to the next weekday.
  let day = local;
  if (!isWeekday(local) || minutes > DAY_ENDS_AT) {
    do day = localParts(addMs(noon(day), 24 * HOUR));
    while (!isWeekday(day));
  }
  return addMs(fromLocal(`${day.dayKey} 08:00`), gap * MINUTE);
}

/** Turns a data entry into the request an agent submits. `idOf` finds the ids of the purchases it cites. */
export function toRequest(
  entry: PurchaseEntry,
  id: string,
  submittedAt: Iso,
  source: PurchaseRequest["source"],
  idOf: (key: string) => string | undefined,
): PurchaseRequest {
  const cited = [...(entry.cites ?? []), ...(entry.renews ? [entry.renews] : [])];
  return {
    id,
    agentId: entry.agent,
    vendorId: entry.vendor,
    category: entry.category,
    item: entry.item,
    itemKey: entry.itemKey,
    amountCents: entry.amountCents,
    currency: entry.currency ?? "USD",
    billingCycle: entry.cycle,
    submittedAt,
    justification: entry.justification,
    linkedRequestIds: [...new Set(cited)].flatMap((key) => idOf(key) ?? []),
    renewalOf: (entry.renews && idOf(entry.renews)) || null,
    source,
  };
}

function nextTimeOfDay(earliest: Iso, time: string): Iso {
  const today = localParts(earliest);
  const candidate = fromLocal(`${today.dayKey} ${time}`);
  if (candidate >= earliest) return candidate;
  return fromLocal(`${localParts(addMs(noon(today), 24 * HOUR)).dayKey} ${time}`);
}

/** Midday is never skipped or repeated by a daylight-saving change, so stepping days from it is safe. */
function noon(day: LocalParts): Iso {
  return fromLocal(`${day.dayKey} 12:00`);
}

function isWeekday(day: LocalParts): boolean {
  return day.weekday >= 1 && day.weekday <= 5;
}
