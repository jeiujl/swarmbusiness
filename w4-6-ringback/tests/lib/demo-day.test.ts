import { describe, expect, it } from "vitest";
import { getDemoDay, getDemoNow, isWorkingDay } from "@/lib/demo-day";
import { formatTime } from "@/lib/time";

describe("demo day", () => {
  it("is today on a working day", () => {
    expect(getDemoDay(new Date(2026, 11, 23, 9, 0))).toBe("2026-12-23");
  });

  it("falls back to Friday on a weekend", () => {
    expect(getDemoDay(new Date(2026, 11, 19, 9, 0))).toBe("2026-12-18");
    expect(getDemoDay(new Date(2026, 11, 20, 23, 59))).toBe("2026-12-18");
  });

  it("falls back over a public holiday and the weekend behind it", () => {
    // Christmas 2026 is a Friday.
    expect(getDemoDay(new Date(2026, 11, 25, 9, 0))).toBe("2026-12-24");
    expect(getDemoDay(new Date(2026, 11, 27, 9, 0))).toBe("2026-12-24");
    // Nobody rests on the Monday, whatever fell on the weekend.
    expect(getDemoDay(new Date(2026, 11, 28, 9, 0))).toBe("2026-12-28");
  });

  it("is a day that no demo shop has off, not only the first one", () => {
    // Remembrance Day: Calgary and Vancouver are closed, Toronto is not.
    expect(isWorkingDay("2026-11-11")).toBe(false);
    expect(getDemoDay(new Date(2026, 10, 11, 9, 0))).toBe("2026-11-10");
  });

  it("rests at 7:42 PM", () => {
    expect(formatTime(getDemoNow(new Date(2026, 11, 23)))).toBe("7:42 PM");
  });
});
