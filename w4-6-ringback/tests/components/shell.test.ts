import { describe, expect, it } from "vitest";
import { DESTINATIONS, isActive } from "@/components/shell/nav";
import { describeShopStatus } from "@/components/shell/shop-status";
import type { DayHours, OpeningTimes } from "@/lib/types";

const open: DayHours = { open: true, from: "08:00", to: "18:00" };
const closed: DayHours = { open: false, from: "08:00", to: "18:00" };
const week: OpeningTimes = {
  hours: [closed, open, open, open, open, open, closed],
  holidays: null,
};

describe("the lamp beside the shop", () => {
  // December 25, 2026 is a Friday.
  it.each([
    ["during the day", "2026-12-25T14:15:00", true, "Open until 6:00 PM"],
    ["the same evening", "2026-12-25T19:42:00", false, "Closed since 6:00 PM"],
    ["the next morning before opening", "2026-12-24T06:30:00", false, "Closed since Wed 6:00 PM"],
    ["over the weekend", "2026-12-27T11:00:00", false, "Closed since Fri 6:00 PM"],
  ])("%s", (_when, now, isOpen, text) => {
    expect(describeShopStatus(now, week)).toEqual({ open: isOpen, text });
  });

  it("copes with a shop that never opens", () => {
    const never: OpeningTimes = {
      hours: [closed, closed, closed, closed, closed, closed, closed],
      holidays: null,
    };
    expect(describeShopStatus("2026-12-25T12:00:00", never)).toEqual({
      open: false,
      text: "Closed all week",
    });
  });
});

describe("destinations", () => {
  const lit = (pathname: string) =>
    DESTINATIONS.filter((destination) => isActive(destination, pathname)).map(({ href }) => href);

  it("light exactly one key on every screen and none elsewhere", () => {
    for (const { href } of DESTINATIONS) expect(lit(href)).toEqual([href]);
    expect(lit("/calls/NL-4131")).toEqual(["/calls"]);
    expect(lit("/callsheet")).toEqual([]);
  });

  it("leave room for More on a phone", () => {
    expect(DESTINATIONS.filter((destination) => destination.tab)).toHaveLength(4);
  });
});
