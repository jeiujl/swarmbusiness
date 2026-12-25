import { describe, expect, it } from "vitest";
import { wantKey, withoutQuantity } from "@/lib/export/asked-for";
import { lostBecause } from "@/lib/export/lost";

/** What reports make of words that people typed. */

describe("what was asked for, without how many", () => {
  it.each([
    ['2 bx unicorn clamps 1/2"', 'unicorn clamps 1/2"'],
    ["(4) Hilti KB-TZ2 anchors", "Hilti KB-TZ2 anchors"],
    ["qty 6 - Trane CNT05165", "Trane CNT05165"],
    ["- 3 ea stove pipe 6in", "stove pipe 6in"],
    ["Trane CNT05165 x 2", "Trane CNT05165"],
    ["duct board 1in, 4 pcs", "duct board 1in"],
    ["2x QO120 breaker", "QO120 breaker"],
    ["50 ft of 16/3 cord", "16/3 cord"],
    ["union 3/4, qty 6", "union 3/4"],
    ["3 jugs of 404a", "404a"],
    ["Filters 16x20x1 - 4 cases", "Filters 16x20x1"],
    ["Nightlights with sensor - 12", "Nightlights with sensor"],
    ["E-stop, 22mm, twist release ....... 2", "E-stop, 22mm, twist release"],
    ["7500 watt portable generator, 1", "7500 watt portable generator"],
    ["Fire damper, 12 x 12, UL 555, Greenheck FD-150 or equal 8", "Fire damper, 12 x 12, UL 555, Greenheck FD-150 or equal"],
    // These numbers are the thing and not how many.
    ["3/4 brass union", "3/4 brass union"],
    ["20x25x1 filters", "20x25x1 filters"],
    ['12" flex duct', '12" flex duct'],
    ["12 x 12 x 6 transition", "12 x 12 x 6 transition"],
    ["2 pole 30A breaker, 4 ea", "2 pole 30A breaker"],
    ["12THHN black", "12THHN black"],
    ["filters 20 x 25 x 1", "filters 20 x 25 x 1"],
    ["1 1/2 no hub band", "1 1/2 no hub band"],
    ["pipe hanger, 3/4", "pipe hanger, 3/4"],
    ["7/8 soft copper 150 ft", "7/8 soft copper 150 ft"],
    ["40 breakers and 12 rolls", "breakers and 12 rolls"],
    // Take-offs have the section of the spec in front and the count behind.
    ["26 28 16.16   Disconnect, 60A   16", "Disconnect, 60A"],
    ["23 23 00 Line set, 3/8 x 3/4, 50 ft 16", "Line set, 3/8 x 3/4, 50 ft"],
    // Nothing but a number is left as it is.
    ["12", "12"],
  ])("takes how many out of %j", (written, wanted) => {
    expect(withoutQuantity(written)).toBe(wanted);
  });

  it("reads a line of nothing but dots or dashes without getting stuck on it", () => {
    const start = performance.now();
    for (const run of [".", "-", "1", ",", " x 1", "1 "]) withoutQuantity(`strut ${run.repeat(50_000)}!`);
    expect(performance.now() - start).toBeLessThan(500);
  });

  it("sees one thing behind two ways of writing it", () => {
    expect(wantKey("1 Trane CNT05165 board")).toBe(wantKey("trane cnt-05165"));
    expect(wantKey("2 bx unicorn clamps")).toBe(wantKey("Unicorn clamp, 6 ea"));
    expect(wantKey("1/2 union")).not.toBe(wantKey("3/4 union"));
    expect(wantKey("50 ft of line set")).toBe(wantKey("line set"));
  });
});

describe("why a quote was lost", () => {
  it.each([
    ["Price: 4% over", "Price", "4% over"],
    ["Too slow", "Too slow", ""],
    ["Did not have it. Needed it the same day.", "Did not have it", "Needed it the same day."],
    ["Stock: only half of it", "Did not have it", "only half of it"],
    ["Another reason: his cousin has a van", "Another reason", "his cousin has a van"],
    // Remarks from before there were reasons to pick from.
    ["Bought elsewhere. They beat us by $40", "Price", "They beat us by $40"],
    ["GC postponed the job to spring", "Job cancelled or on hold", "GC postponed the job to spring"],
    ["Bought elsewhere", "Another reason", "Bought elsewhere"],
  ])("reads %j", (note, reason, said) => {
    expect(lostBecause(note)).toEqual({ reason, words: said });
  });

  it("does without a remark", () => {
    expect(lostBecause(undefined)).toEqual({ reason: "Another reason", words: "" });
  });
});
