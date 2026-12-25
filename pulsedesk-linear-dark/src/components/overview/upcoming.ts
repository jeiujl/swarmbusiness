import type { Appointment } from "@/lib/types";

const MINUTE = 60_000;

/** Still going ahead, soonest first. A visit that has started counts until it ends. */
export function upcoming(appointments: Appointment[], now: number): Appointment[] {
  return appointments
    .filter(
      ({ status, startAt, durationMin }) =>
        (status === "held" || status === "confirmed") && startAt + durationMin * MINUTE > now,
    )
    .toSorted((a, b) => a.startAt - b.startAt);
}
