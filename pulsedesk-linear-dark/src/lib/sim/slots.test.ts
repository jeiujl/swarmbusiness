import { describe, expect, it } from "vitest";
import type { Booked, Schedule } from "@/lib/data/calendar";
import type { TeamMember } from "@/lib/types";
import { type SlotRequest, findOpenings, nextOpening, sayChoices, sayTaken } from "./slots";

// A zone with daylight saving, whatever the machine is set to.
process.env.TZ = "America/Chicago";

const HOUR = 3_600_000;
const DANA: TeamMember = { id: "dana", name: "Dana", role: "Estimator" };
const LEE: TeamMember = { id: "lee", name: "Lee", role: "Estimator" };
const PAT: TeamMember = { id: "pat", name: "Pat", role: "Owner" };

const schedule: Schedule = {
  hours: [null, [8, 17], [8, 17], [8, 17], [8, 17], [8, 17], null],
  workdays: [1, 2, 3, 4, 5],
  starts: ["8:00", "10:00", "13:00", "15:00"],
  windowHours: 2,
};

const at = (year: number, month: number, day: number, hour = 0, minute = 0) =>
  new Date(year, month - 1, day, hour, minute).getTime();
const read = (time: number | undefined) =>
  time === undefined
    ? undefined
    : new Date(time).toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "numeric",
      });

const TUESDAY = at(2026, 10, 13, 9);

function find(request: Partial<SlotRequest> = {}) {
  const openings = findOpenings({
    schedule,
    team: [PAT, DANA],
    booked: [],
    visit: { who: /estimator/i, minutes: 60 },
    urgency: "this_week",
    now: TUESDAY,
    ...request,
  });
  return (
    openings && {
      who: openings.person.id,
      slots: openings.slots.map(read),
      fitsWish: openings.fitsWish,
    }
  );
}

const visit = (assigneeId: string, startAt: number, hours = 1): Booked => ({
  assigneeId,
  startAt,
  durationMin: hours * 60,
  status: "confirmed",
});

describe("finding two openings", () => {
  it("offers the next day, and another day in the other half", () => {
    expect(find()).toEqual({
      who: "dana",
      slots: ["Wed, Oct 14, 8 AM", "Thu, Oct 15, 1 PM"],
      fitsWish: true,
    });
  });

  it("goes out the same day when it is urgent, with time to drive there", () => {
    expect(find({ urgency: "now" })?.slots).toEqual(["Tue, Oct 13, 10 AM", "Tue, Oct 13, 1 PM"]);
    expect(find({ urgency: "now", now: TUESDAY + HOUR / 2 })?.slots[0]).toBe("Tue, Oct 13, 1 PM");
  });

  it("gives somebody in no hurry a day more", () => {
    expect(find({ urgency: "flexible" })?.slots[0]).toBe("Thu, Oct 15, 8 AM");
  });

  it("goes past the weekend and past a holiday", () => {
    expect(find({ now: at(2026, 10, 16, 16) })?.slots).toEqual([
      "Mon, Oct 19, 8 AM",
      "Tue, Oct 20, 1 PM",
    ]);
    // Christmas is a Friday in 2026.
    expect(find({ now: at(2026, 12, 24, 16) })?.slots[0]).toBe("Mon, Dec 28, 8 AM");
    expect(find({ now: at(2026, 12, 25, 11), urgency: "now" })?.slots[0]).toBe("Mon, Dec 28, 8 AM");
    expect(find({ now: at(2026, 12, 31, 16) })?.slots[0]).toBe("Mon, Jan 4, 8 AM");
  });

  it("keeps the clock right when daylight saving starts and ends", () => {
    expect(find({ now: at(2027, 3, 13, 12) })?.slots).toEqual([
      "Mon, Mar 15, 8 AM",
      "Tue, Mar 16, 1 PM",
    ]);
    expect(find({ now: at(2026, 10, 31, 12) })?.slots[0]).toBe("Mon, Nov 2, 8 AM");
    const wish = { label: "Monday afternoon", spans: [], weekdays: [1], fromHour: 12 };
    expect(find({ now: at(2026, 10, 31, 12), wish })?.slots[0]).toBe("Mon, Nov 2, 1 PM");
  });

  it("never books somebody twice, and forgets cancelled visits", () => {
    const wednesday = at(2026, 10, 14, 8);
    expect(find({ booked: [visit("dana", wednesday)] })?.slots[0]).toBe("Wed, Oct 14, 10 AM");
    expect(find({ booked: [visit("dana", wednesday, 6)] })?.slots[0]).toBe("Wed, Oct 14, 3 PM");
    expect(find({ booked: [visit("pat", wednesday)] })?.slots[0]).toBe("Wed, Oct 14, 8 AM");
    const cancelled: Booked = { ...visit("dana", wednesday), status: "cancelled" };
    expect(find({ booked: [cancelled] })?.slots[0]).toBe("Wed, Oct 14, 8 AM");
  });

  it("sends whoever is free first", () => {
    const booked = [visit("dana", at(2026, 10, 14, 8), 9)];
    expect(find({ team: [DANA, LEE], booked })?.who).toBe("lee");
    expect(find({ team: [DANA, LEE] })?.who).toBe("dana");
  });

  it("finds nothing when everybody is full, or nobody can do it", () => {
    const booked = Array.from({ length: 30 }, (_, day) => visit("dana", at(2026, 10, 13 + day, 6), 14));
    expect(find({ booked })).toBeNull();
    expect(find({ visit: { who: /plumber/, minutes: 60 } })).toBeNull();
  });

  it("offers one time when only one is left", () => {
    const booked = Array.from({ length: 30 }, (_, day) =>
      visit("dana", at(2026, 10, 13 + day, 8), 9),
    ).filter(({ startAt }) => new Date(startAt).getDate() !== 20);
    booked.push(visit("dana", at(2026, 10, 20, 8), 7));
    expect(find({ booked })?.slots).toEqual(["Tue, Oct 20, 3 PM"]);
  });

  it("does not start a visit it cannot finish before closing", () => {
    expect(find({ visit: { who: /estimator/i, minutes: 180 } })?.slots).toEqual([
      "Wed, Oct 14, 8 AM",
      "Thu, Oct 15, 1 PM",
    ]);
  });

  it("keeps to the notice a visit needs", () => {
    const patchTest = { who: /estimator/i, minutes: 45, noticeDays: 7 };
    expect(find({ visit: patchTest })?.slots[0]).toBe("Tue, Oct 20, 8 AM");
  });
});

describe("the time they asked for", () => {
  const wish = { label: "", spans: [] };

  it("comes first when it is free", () => {
    expect(find({ wish: { ...wish, inDays: 0 } })?.slots).toEqual([
      "Tue, Oct 13, 10 AM",
      "Tue, Oct 13, 1 PM",
    ]);
    expect(find({ wish: { ...wish, weekdays: [5], fromHour: 12 } })?.slots).toEqual([
      "Fri, Oct 16, 1 PM",
      "Fri, Oct 23, 1 PM",
    ]);
    expect(find({ wish: { ...wish, untilHour: 12 } })?.slots).toEqual([
      "Wed, Oct 14, 8 AM",
      "Thu, Oct 15, 8 AM",
    ]);
    expect(find({ wish: { ...wish, beforeWeekday: 4 } })?.slots).toEqual([
      "Wed, Oct 14, 8 AM",
      "Wed, Oct 14, 10 AM",
    ]);
  });

  it("may be today when tomorrow is too late", () => {
    expect(find({ wish: { ...wish, beforeWeekday: 3 } })).toEqual({
      who: "dana",
      fitsWish: true,
      slots: ["Tue, Oct 13, 10 AM", "Tue, Oct 13, 1 PM"],
    });
  });

  it("is said not to be open when it is not", () => {
    const sunday = find({ wish: { ...wish, weekdays: [0] } });
    expect(sunday).toMatchObject({ fitsWish: false, slots: ["Wed, Oct 14, 8 AM", "Thu, Oct 15, 1 PM"] });
    expect(find({ wish: { ...wish, fromHour: 18 } })?.fitsWish).toBe(false);
  });
});

describe("saying it", () => {
  it("names the day once when both times are on it", () => {
    const [monday, tuesday] = [at(2026, 10, 19, 10), at(2026, 10, 20, 13)];
    expect(sayChoices([monday, tuesday], TUESDAY, schedule, "en")).toBe(
      "Monday 10 to 12 or Tuesday, Oct 20, 1 to 3",
    );
    expect(sayChoices([monday, monday + 3 * HOUR], TUESDAY, schedule, "en")).toBe(
      "Monday 10 to 12 or 1 to 3",
    );
    expect(sayChoices([monday], TUESDAY, schedule, "en")).toBe("Monday 10 to 12");
    expect(sayChoices([TUESDAY + HOUR, TUESDAY + 4 * HOUR], TUESDAY, schedule, "es")).toBe(
      "hoy de 10 a 12 o de 1 a 3",
    );
    const exact: Schedule = { ...schedule, windowHours: undefined };
    expect(sayChoices([monday, monday + 3 * HOUR], TUESDAY, exact, "en")).toBe(
      "Monday at 10:00 or 1:00",
    );
  });

  it("lets somebody take one the way they would say it", () => {
    const [monday, tuesday] = [at(2026, 10, 19, 10), at(2026, 10, 20, 13)];
    expect(sayTaken([monday, tuesday], monday, TUESDAY, schedule, "en")).toBe("Monday");
    /* A week from today, so "Tuesday" could be this one. */
    expect(sayTaken([monday, tuesday], tuesday, TUESDAY, schedule, "en")).toBe("the 20th");
    expect(sayTaken([monday, monday + 3 * HOUR], monday + 3 * HOUR, TUESDAY, schedule, "en")).toBe("1 to 3");
    expect(sayTaken([monday, monday + 3 * HOUR], monday, TUESDAY, schedule, "es")).toBe("de 10 a 12");
    expect(sayTaken([monday], monday, TUESDAY, schedule, "es")).toBe("el lunes");
  });
});

describe("when somebody is in again", () => {
  const opens = (time: number) => read(nextOpening(schedule, time));

  it("is this morning, tomorrow, or after the weekend", () => {
    expect(opens(at(2026, 10, 13, 6))).toBe("Tue, Oct 13, 8 AM");
    expect(opens(at(2026, 10, 13, 18))).toBe("Wed, Oct 14, 8 AM");
    expect(opens(at(2026, 10, 16, 17))).toBe("Mon, Oct 19, 8 AM");
  });

  it("is not on a holiday, and is at the right hour after the clocks change", () => {
    expect(opens(at(2026, 12, 24, 20))).toBe("Mon, Dec 28, 8 AM");
    expect(opens(at(2027, 3, 13, 12))).toBe("Mon, Mar 15, 8 AM");
    expect(opens(at(2026, 10, 31, 12))).toBe("Mon, Nov 2, 8 AM");
  });
});
