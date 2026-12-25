import { describe, expect, it } from "vitest";
import { listAround } from "./neighbours";

describe("listAround", () => {
  const everyone = ["a", "b", "c", "d"];

  it("keeps the order of the list someone came from", () => {
    expect(listAround("c", everyone, ["d", "c", "a"])).toEqual(["d", "c", "a"]);
  });

  it("uses everyone when the list does not have them, or is from another industry", () => {
    expect(listAround("b", everyone, ["a", "d"])).toBe(everyone);
    expect(listAround("a", everyone, ["x", "y"])).toBe(everyone);
    expect(listAround("a", everyone, [])).toBe(everyone);
  });

  it("leaves out contacts who are gone since", () => {
    expect(listAround("a", everyone, ["x", "a", "y", "b"])).toEqual(["a", "b"]);
  });
});
