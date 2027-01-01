import { describe, expect, it } from "vitest";
import { read } from "./engine-lines";

/** The first line's item, how sure we are, and the first reason of the nearest item when there is none. */
function firstOf(text: string) {
  const [{ written, match, alternatives }] = read(text).lines;
  return { qty: written.qty, item: match?.skuId ?? null, sure: match?.confidence ?? 0, closest: alternatives[0]?.evidence[0] ?? "" };
}

describe("shaft sizes", () => {
  it.each([
    ["1 pillow block 1 7/16", 1, "FYH-UCP207-23"],
    ["1 pillow block 1-7/16", 1, "FYH-UCP207-23"],
    ['1 pillow block 1 7/16"', 1, "FYH-UCP207-23"],
    ['1 pillow block 1-7/16" bore', 1, "FYH-UCP207-23"],
    ["2 pillow blocks 1 3/16", 2, "FYH-UCP206-19"],
    ["1 1 7/16 pillow block", 1, "FYH-UCP207-23"],
    ["2 - 1 3/16 pillow block bearings", 2, "FYH-UCP206-19"],
  ])("are read with a space, a hyphen or an inch sign: %s", (text, qty, item) => {
    const first = firstOf(text);
    expect(first).toMatchObject({ qty, item });
    expect(first.sure).toBeGreaterThanOrEqual(90);
  });

  it.each(["2 pillow blocks 1 15/16", "2 pillow blocks 2 3/16", "1 pillow block 2-7/16", "1 pillow block 2 15/16 bore", "1 pillow block 3 7/16"])("that we do not carry are not taken for another: %s", (text) => {
    const { item, closest } = firstOf(text);
    expect(item).toBeNull();
    expect(closest).toMatch(/^They wrote [123]-\d+\/16 inch, this is 1(-\d+\/\d+)? inch$/);
  });

  it.each([
    ["2 3/16 x 1-1/4 tapcons", 2, "TAP-HWH-316-114"],
    ["1 3/16 x 3 toggle bolts", 1, "DOT-TB-316-3"],
  ])("are not made out of a count and a size: %s", (text, qty, item) => {
    expect(firstOf(text)).toMatchObject({ qty, item });
  });
});

describe("a bushing with its bore behind the type", () => {
  it.each(["1 bushing H 1-1/8", "1 bushing H 1-1/4", "1 bushing H 1-3/8", "1 bushing H 1-7/16", "2 bushings H 1 1/8", "1 H1-1/8 bushing", "1 browning H-1-1/8", "1 H bushing 1-1/8", "1 bushing QD SK 1-7/16", "1 UCP205-16 1-7/16", "2 UCP207-23-1/8"])("is held back when the bore is not the one we have: %s", (text) => {
    expect(firstOf(text).sure).toBeLessThan(70);
  });

  it.each([
    ["1 bushing H 1", "BRO-H-1"],
    ['1 bushing H 1"', "BRO-H-1"],
    ["1 bushing H 7/8", "BRO-H-7-8"],
    ["1 H 7/8 bushing", "BRO-H-7-8"],
    ["2 UCP207-23 1-7/16", "FYH-UCP207-23"],
  ])("is taken when it is: %s", (text, item) => {
    const first = firstOf(text);
    expect(first.item).toBe(item);
    expect(first.sure).toBeGreaterThanOrEqual(90);
  });
});
