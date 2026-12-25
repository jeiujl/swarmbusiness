import { describe, expect, it } from "vitest";
import { strays } from "../flow";

const moved = (was: string, is: string) => [...strays([...was], [...is])].join("");

describe("rows that changed places", () => {
  it.each([
    ["nothing moved", "abcd", "abcd", ""],
    ["one went to the end, the rest only closed up", "abcd", "bcda", "a"],
    ["one came to the front", "abcd", "dabc", "d"],
    ["new and gone rows don’t count", "abcd", "xacyd", ""],
    ["two swapped from far apart", "abcde", "ebcda", "ae"],
    ["nothing was there before", "", "abc", ""],
  ])("%s", (_, was, is, expected) => {
    expect([...moved(was, is)].sort().join("")).toBe(expected);
  });
});
