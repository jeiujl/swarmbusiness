import { describe, expect, it } from "vitest";
import { checksOf, linesOf } from "./engine-lines";

describe("fittings in a list of one material", () => {
  it.each([
    ["rigid above", '10 sticks 1" rigid\n4 1" LBs', "4 LB37"],
    ["rigid in one sentence", 'Need 3 lengths of 1" rigid, 2 lengths 2" rigid, 4 1" LBs', "4 LB37"],
    ["plastic above", '10 sticks 1" pvc\n4 1" LBs', "4 E986F"],
    ["a material of its own", '10 sticks 1" rigid\n4 1" pvc LBs', "4 E986F"],
  ])("are of that material: %s", (_, text, line) => {
    expect(linesOf(text).at(-1)).toBe(line);
    expect(checksOf(text).at(-1)).toEqual([]);
  });

  it("are asked about when we have none of it", () => {
    expect(checksOf('10 sticks 3/4" EMT\n6 3/4" LBs')[1]).toEqual(["low-confidence"]);
  });

  it("have nothing to do with the wire above them", () => {
    expect(checksOf('500 ft 12 thhn black\n4 1" PVC LBs')[1]).toEqual([]);
  });
});
