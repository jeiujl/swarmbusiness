import { describe, expect, it } from "vitest";
import { nextTouchAt, touchTimes } from "./touch-times";

const at = (month: number, day: number, hour: number, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute).getTime();
const waits = (...minutes: number[]) => minutes.map((offsetMin) => ({ offsetMin }));

describe("touchTimes", () => {
  it("sends on time during a weekday", () => {
    /* Tuesday, Jan 13. */
    expect(touchTimes(waits(10, 1440), at(1, 13, 11))).toEqual([at(1, 13, 11, 10), at(1, 14, 11)]);
  });

  it("holds an evening touch until ten the next morning", () => {
    expect(touchTimes(waits(10), at(1, 13, 20, 47))).toEqual([at(1, 14, 10)]);
  });

  it("does not send two held touches together", () => {
    expect(touchTimes(waits(10, 120), at(1, 13, 20, 47))).toEqual([at(1, 14, 10), at(1, 14, 13)]);
  });

  it("skips the weekend and a holiday Monday", () => {
    /* Friday, Sep 4. Monday the 7th is Labor Day. */
    expect(touchTimes(waits(1440), at(9, 4, 12))).toEqual([at(9, 8, 10)]);
  });

  it("carries a touch that would run past six over to the next day", () => {
    /* The first goes out at 5:30 PM, so three hours later is too late. */
    expect(touchTimes(waits(0, 60), at(1, 13, 17, 30))).toEqual([at(1, 13, 17, 30), at(1, 14, 10)]);
  });

  it("keeps the hour of the day across a clock change", () => {
    /* Clocks go forward in most of the US on Mar 8. The wait is in real minutes. */
    const [sent] = touchTimes(waits(7 * 1440), at(3, 4, 12));
    expect(new Date(sent).getDate()).toBe(11);
    expect([12, 13]).toContain(new Date(sent).getHours());
  });

  it("is empty for a sequence with no steps", () => {
    expect(touchTimes([], at(1, 13, 11))).toEqual([]);
  });
});

describe("nextTouchAt", () => {
  const steps = waits(10, 1440, 4320);
  const enrolledAt = at(1, 13, 11);

  it("says when the next touch is due", () => {
    expect(nextTouchAt(steps, { enrolledAt, stepIndex: 1 }, at(1, 13, 12))).toBe(at(1, 14, 11));
  });

  it("sends an overdue touch at the next allowed moment", () => {
    expect(nextTouchAt(steps, { enrolledAt, stepIndex: 1 }, at(1, 15, 12))).toBe(at(1, 15, 12));
    expect(nextTouchAt(steps, { enrolledAt, stepIndex: 1 }, at(1, 15, 21))).toBe(at(1, 16, 10));
  });

  it("has nothing to say after the last step", () => {
    expect(nextTouchAt(steps, { enrolledAt, stepIndex: 3 }, at(1, 15, 12))).toBeNull();
  });
});
