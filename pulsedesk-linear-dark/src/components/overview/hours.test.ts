import { describe, expect, it } from "vitest";
import { closedShare, hourShares, leadsComeIn } from "./hours";

describe("hourShares", () => {
  const flat = Array.from({ length: 24 }, () => 5);

  it("adds up to everything, whatever unit it came in", () => {
    const hours = hourShares(flat, { openHour: 8, closeHour: 17 });
    expect(hours.reduce((sum, { share }) => sum + share, 0)).toBeCloseTo(1);
  });

  it("counts the opening hour as open and the closing hour as closed", () => {
    const open = hourShares(flat, { openHour: 8, closeHour: 17 }).filter(({ isOpen }) => isOpen);
    expect(open.map(({ hour }) => hour)).toEqual([8, 9, 10, 11, 12, 13, 14, 15, 16]);
    expect(closedShare(hourShares(flat, { openHour: 8, closeHour: 17 }))).toBeCloseTo(15 / 24);
  });

  it("gives a half hour the benefit of the doubt", () => {
    const hours = hourShares(flat, { openHour: 8.5, closeHour: 17.5 });
    expect(hours[8].isOpen).toBe(true);
    expect(hours[17].isOpen).toBe(true);
    expect(hours[18].isOpen).toBe(false);
  });

  it("copes with no leads at all", () => {
    const hours = hourShares(
      Array.from({ length: 24 }, () => 0),
      { openHour: 8, closeHour: 17 },
    );
    expect(closedShare(hours)).toBe(0);
  });
});

describe("leadsComeIn", () => {
  it("says a fraction only when it is true enough", () => {
    expect(leadsComeIn(0.202)).toBe("1 in 5 leads comes in");
    expect(leadsComeIn(0.34)).toBe("A third of leads come in");
    expect(leadsComeIn(0.5)).toBe("Half of leads come in");
    expect(leadsComeIn(0.365)).toBe("37% of leads come in");
    expect(leadsComeIn(0.03)).toBe("3% of leads come in");
  });
});
