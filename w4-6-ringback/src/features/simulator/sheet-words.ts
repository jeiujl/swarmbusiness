import { formatSlot, formatTime } from "@/lib/time";
import type { ArrivalSlot, LocalIso, Shop, SimRun } from "@/lib/types";

/** "tonight", "tomorrow" or "Monday": what a dispatcher adds after the time. */
function dayWord(slot: ArrivalSlot, relativeTo: LocalIso): string {
  return formatSlot(slot, relativeTo).slice(formatTime(slot.start).length + 1);
}

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** The day for a row of clock times: "Tonight", or "Monday or Tuesday" when they are not on one day. */
export function slotDays(slots: readonly ArrivalSlot[], relativeTo: LocalIso): string {
  return capital([...new Set(slots.map((slot) => dayWord(slot, relativeTo)))].join(" or "));
}

export interface StampWords {
  /** "Booked 8:30 PM" */
  text: string;
  /** "Marco D. on call", or "Tuesday, Owen B." */
  detail: string;
}

/** What the rubber stamp says about the visit a call ended in. Null when it did not end in one. */
export function stampWords(run: SimRun, shop: Pick<Shop, "techs">): StampWords | null {
  const { job } = run;
  if (!job?.slot || job.status !== "booked") return null;
  const text = `${job.rescheduled ? "Moved" : "Booked"} ${formatTime(job.slot.start)}`;

  const day = dayWord(job.slot, run.missedAt);
  const tech = shop.techs.find(({ id }) => id === job.techId);
  if (!tech) return { text, detail: capital(day) };
  // Whoever goes out tonight for an emergency goes because they are on call. Nobody needs the day.
  const rushed = job.urgency === "emergency" && tech.onCall && /^to(night|day)$/.test(day);
  return { text, detail: rushed ? `${tech.name} on call` : `${capital(day)}, ${tech.name}` };
}
