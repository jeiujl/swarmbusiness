import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { isUnclear, noMatchOf } from "@/lib/no-match";

const lineOf = (text: string) => {
  const [line] = runEngine({ text, receivedAt: "2027-01-12T15:00:00.000Z" }).lines;
  return line;
};

describe("why a line has no item", () => {
  it.each([
    ["need 2 of these", "unsaid"],
    ["same as last time", "earlier"],
    ["[Attached: closest match.xls, not read]", "unread"],
    ["1 30 amp disconnect", "near"],
    ["1 trane cnt05165", "none"],
  ])("sorts what the engine says about %j", (text, why) => {
    expect(noMatchOf(lineOf(text))).toBe(why);
  });

  it("is what the match step sums up", () => {
    const { stages } = runEngine({ text: "4 hom120\n1 30 amp disconnect\n1 trane cnt05165", receivedAt: "2027-01-12T15:00:00.000Z" });
    expect(stages.find(({ id }) => id === "match")?.summary).toBe("1 sure, 1 to ask about, 1 not in our catalog");
  });

  it("says nothing about a line that has an item", () => {
    expect(noMatchOf(lineOf("4 hom120"))).toBeNull();
  });

  it("does not take something we do not carry for something unclear", () => {
    expect(isUnclear(lineOf("need 2 of these"))).toBe(true);
    expect(isUnclear(lineOf("same as last time"))).toBe(true);
    expect(isUnclear(lineOf("1 trane cnt05165"))).toBe(false);
    expect(isUnclear(lineOf("4 hom120"))).toBe(false);
  });
});
