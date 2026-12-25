import { clock, startOfDay } from "@/lib/format";
import type { Appointment } from "@/lib/types";

const DAY = 86_400_000;

const isOn = ({ status }: Appointment) => status === "held" || status === "confirmed";

/** Each lead's next visit that is still going ahead. */
export function nextVisits(
  appointments: readonly Appointment[],
  now: number,
): Map<string, Appointment> {
  const next = new Map<string, Appointment>();
  for (const appointment of appointments) {
    const { leadId, startAt, durationMin } = appointment;
    if (!leadId || !isOn(appointment) || startAt + durationMin * 60_000 < now) continue;
    const known = next.get(leadId);
    if (!known || startAt < known.startAt) next.set(leadId, appointment);
  }
  return next;
}

/** Fits a card: "Today 9:00 AM", "Thu 9:00 AM" within the week, then "Jan 8, 9:00 AM". */
export function visitLabel(startAt: number, now: number): string {
  const days = Math.round((startOfDay(startAt) - startOfDay(now)) / DAY);
  if (days === 0) return `Today ${clock(startAt)}`;
  if (days === 1) return `Tomorrow ${clock(startAt)}`;
  if (days > 1 && days < 7) {
    return `${new Date(startAt).toLocaleDateString("en-US", { weekday: "short" })} ${clock(startAt)}`;
  }
  const date = new Date(startAt).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  return `${date}, ${clock(startAt)}`;
}
