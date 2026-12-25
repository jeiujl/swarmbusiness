import { describe, expect, it } from "vitest";
import { DEMO_BOOK } from "@/lib/book";
import { locate } from "../../scripts/eval/score";
import { HELD_OUT } from "../fixtures/held-out";

/** An answer key with mistakes in it would mark the engine down for being right. */
describe("the held-out requests", () => {
  it("are forty, each with its own number", () => {
    expect(HELD_OUT).toHaveLength(40);
    expect(new Set(HELD_OUT.map(({ id }) => id)).size).toBe(40);
  });

  it.each(HELD_OUT)("$id quotes its own text and names items we carry", ({ body, expected, from }) => {
    expect(locate(body, expected.lines)).not.toContain(null);
    for (const { skuId, alsoAcceptable = [], qty } of expected.lines) {
      for (const id of [skuId, ...alsoAcceptable]) expect(id === null || DEMO_BOOK.sku(id), `${id}`).toBeTruthy();
      expect(qty).toBeGreaterThan(0);
    }
    if (expected.po) expect(body).toContain(expected.po);
    expect(from.email).toMatch(/\.example$/);
  });
});
