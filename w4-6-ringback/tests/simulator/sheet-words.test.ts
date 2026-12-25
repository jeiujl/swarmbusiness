import { describe, expect, it } from "vitest";
import { slotDays, stampWords } from "@/features/simulator/sheet-words";
import { burstPipe, movedVisit, play, priceCheck, shop, wrongNumber } from "../engine/fixtures";

const NOW = "2026-12-23T19:42:10";
const slot = (start: string) => ({ start: `2026-12-${start}`, windowMin: 60 });

describe("the day beside the times on offer", () => {
  it("is said once when both are on the same day", () => {
    expect(slotDays([slot("23T20:30:00"), slot("23T21:15:00")], NOW)).toBe("Tonight");
    expect(slotDays([slot("28T08:00:00"), slot("28T10:00:00")], NOW)).toBe("Monday");
  });

  it("covers two days, and none", () => {
    expect(slotDays([slot("23T20:30:00"), slot("24T08:00:00")], NOW)).toBe("Tonight or tomorrow");
    expect(slotDays([], NOW)).toBe("");
  });
});

describe("the stamp", () => {
  it("names the tech on call for tonight's emergency", () => {
    expect(stampWords(play({ scenario: burstPipe }), shop)).toEqual({
      text: "Booked 8:30 PM",
      detail: "Marco D. on call",
    });
  });

  it("says a moved visit was moved, and to which day", () => {
    const words = stampWords(play({ scenario: movedVisit }), shop);
    expect(words?.text).toMatch(/^Moved \d{1,2}:\d{2} [AP]M$/);
    expect(words?.detail).toMatch(/^[A-Z][a-z]+, [A-Z][a-z]+ [A-Z]\.$/);
  });

  it("stays off anything without a visit", () => {
    expect(stampWords(play({ scenario: priceCheck }), shop)).toBeNull();
    expect(stampWords(play({ scenario: wrongNumber }), shop)).toBeNull();
  });
});
