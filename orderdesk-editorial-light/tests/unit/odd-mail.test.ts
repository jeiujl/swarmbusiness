import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";
import { ODD_MAIL } from "../fixtures/odd-mail";
import { readAll } from "./odd-mail";

/** Messages written to trip the reader up. These numbers only ever get better. */
describe("odd messages", () => {
  const all = readAll(ODD_MAIL);

  it("put nothing wrong on the order without a question", () => {
    expect(all.wrong).toEqual([]);
    expect(all.invented).toEqual([]);
  });

  it("lose nothing they name, but for a word that could be anything", () => {
    expect(all.lost).toEqual(["b20: ?NC:bits*1"]);
  });

  it("are read as well as they ever were, and with as few needless questions", () => {
    expect(all.right).toBeGreaterThanOrEqual(377);
    expect(all.doubted.length).toBeLessThanOrEqual(4);
  });

  it.each(ODD_MAIL.flatMap(({ id, text, po }) => (po ? [[id, po, text]] : [])))("give up their PO number: %s, %s", (_, po, text) => {
    expect(runEngine({ text, receivedAt: "2027-01-12T16:30:00.000Z" }).header.po?.value).toBe(po);
  });
});
