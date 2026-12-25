import { type Booked, isFree, type Schedule, startsOn } from "@/lib/data/calendar";

const LOOK_AHEAD_DAYS = 90;

export interface OpenDay {
  /** Midnight, local time. */
  day: number;
  /** Start times still free, earliest first. */
  starts: number[];
}

/** The next days with room for a visit. Closed days, holidays and full days are left out. */
export function openDays(
  schedule: Schedule,
  booked: readonly Booked[],
  {
    from,
    minutes,
    assigneeId,
    count,
  }: {
    /** Nothing starts before this. */
    from: number;
    minutes: number;
    /** Only this person's visits are in the way. */
    assigneeId: string;
    /** How many days to look for. */
    count: number;
  },
): OpenDay[] {
  const first = new Date(from);
  const days: OpenDay[] = [];
  for (let i = 0; i < LOOK_AHEAD_DAYS && days.length < count; i++) {
    const day = new Date(first.getFullYear(), first.getMonth(), first.getDate() + i);
    const starts = startsOn(schedule, day, minutes).filter(
      (start) => start >= from && isFree(booked, assigneeId, start, minutes),
    );
    if (starts.length > 0) days.push({ day: day.getTime(), starts });
  }
  return days;
}
