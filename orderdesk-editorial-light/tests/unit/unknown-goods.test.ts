import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";

/** Goods the catalog has no word for. They have to end up on a line that says so, and never vanish. */
const linesOf = (text: string) =>
  runEngine({ text, receivedAt: "2027-01-12T15:00:00.000Z" }).lines.map(({ qty, match, source }) => [qty, match?.skuId ?? null, source.text]);

describe("goods we have no word for", () => {
  it("keeps them when they are named in a sentence", () => {
    expect(linesOf("need 2 ladders and 6 HOM120")).toEqual([
      [2, null, "2 ladders"],
      [6, "SQD-HOM120", "6 HOM120"],
    ]);
  });

  it("keeps them in a list", () => {
    expect(linesOf("6 HOM120\n1 ladder\n2 respirators\n3 gizmo").map(([qty, sku]) => [qty, sku])).toEqual([
      [6, "SQD-HOM120"],
      [1, null],
      [2, null],
      [3, null],
    ]);
  });

  it("keeps the only thing somebody asks for", () => {
    expect(linesOf("Need 2 ladders")).toEqual([[2, null, "2 ladders"]]);
  });

  it.each(["2 days", "1 more thing", "3 guys on site", "2nd floor"])("takes %j for talk", (talk) => {
    expect(linesOf(`6 HOM120\n${talk}`)).toEqual([[6, "SQD-HOM120", "6 HOM120"]]);
  });
});

describe("a text of nothing but junk", () => {
  /** Anybody can mail us one, and the engine serves everybody in turn. */
  const SIZE = 60_000;
  const LONGEST_MS = 4000;

  it.each(["z ", "1 ", "one ", "a, b, ", "3/4 ", "2 QO120 ", "2 QO120 breaker\n", "z\n"])(
    "is read as fast as any other text: %j",
    (bit) => {
      const text = bit.repeat(SIZE / bit.length);
      const start = performance.now();
      runEngine({ text, receivedAt: "2027-01-12T15:00:00.000Z" });
      expect(performance.now() - start).toBeLessThan(LONGEST_MS);
    },
    LONGEST_MS * 10,
  );
});
