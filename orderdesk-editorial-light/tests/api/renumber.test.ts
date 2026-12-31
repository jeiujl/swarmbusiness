import { beforeEach, describe, expect, it } from "vitest";
import { seedQuotes } from "@/lib/desk";
import { pastedDoc } from "@/lib/documents";
import { openOrder, useDesk } from "@/lib/store";
import type { Quote } from "@/lib/types";

/** What the browser does when the server says that a quote number is somebody else's. */

const desk = () => useDesk.getState();

let count = 0;
function file(text = "12 QO120"): { docId: string; quote: Quote } {
  const docId = `doc-${count++}`;
  desk().open({ ...pastedDoc(text, new Date()), id: docId });
  desk().skip();
  return { docId, quote: desk().approveOrder(docId)! };
}

beforeEach(() => desk().resetDemo());

describe("giving a quote another number", () => {
  it("changes it on the quote, on its order and on what happened to it", () => {
    const { docId, quote } = file();
    desk().logQuote(quote.id, "won", "PO 4471");
    const moved = desk().renumber(quote.id, "Q-10500")!;
    expect(moved).toMatchObject({ id: "Q-10500", totals: quote.totals });
    expect(moved.events.map(({ kind }) => kind)).toEqual(["approved", "won"]);
    expect(openOrder(desk(), docId)!.work).toMatchObject({ quoteId: "Q-10500", approved: true });
    expect(desk().quotes.map(({ id }) => id)).toEqual(["Q-10500"]);
    expect(desk().events).toEqual({ "Q-10500": [expect.objectContaining({ note: "PO 4471" })] });

    desk().revise(docId);
    expect(desk().approveOrder(docId)).toMatchObject({ id: "Q-10500", revision: 2 });
  });

  it("takes the next one this browser has not used, and gives out neither again", () => {
    const [first, second] = [file().quote, file().quote];
    // The server cannot know that the number after it is taken here.
    expect(desk().renumber(first.id, second.id)!.id).toBe("Q-10434");
    expect(file().quote.id).toBe("Q-10435");
    // Once more, when somebody was faster again. The first number still leads to it.
    desk().renumber("Q-10434", "Q-10440");
    expect(desk().renumbered).toEqual({ [first.id]: "Q-10440", "Q-10434": "Q-10440" });
    expect(desk().renumber("Q-99999", "Q-10441")).toBeNull();
  });

  it("works for a quote that was here when the demo opened, which then is not there twice", () => {
    const seed = seedQuotes().find(({ rfqId }) => rfqId !== null)!;
    const moved = desk().renumber(seed.id, "Q-10600")!;
    expect(moved).toMatchObject({ id: "Q-10600", createdAt: seed.createdAt });
    expect(openOrder(desk(), seed.rfqId!)!.work.quoteId).toBe("Q-10600");
    expect(desk().renumber(moved.id, seed.id)!.id).not.toBe(seed.id);
  });

  it("keeps the numbers it had before, also on the next revision", () => {
    const { docId, quote } = file();
    expect(quote).not.toHaveProperty("formerIds");
    desk().renumber(quote.id, "Q-10500");
    expect(desk().renumber("Q-10500", "Q-10501")).toMatchObject({ formerIds: [quote.id, "Q-10500"] });
    desk().revise(docId);
    expect(desk().approveOrder(docId)).toMatchObject({ id: "Q-10501", revision: 2, formerIds: [quote.id, "Q-10500"] });
  });

  it("follows into orders that repeat it", () => {
    const { quote } = file();
    const again = "doc-again";
    desk().open({ ...pastedDoc("same as last time", new Date()), id: again });
    const [line] = openOrder(desk(), again)!.result.lines;
    desk().repeatOrder(again, line.id, quote.id, [{ skuId: quote.lines[0].skuId, qty: 3 }]);
    desk().renumber(quote.id, "Q-10700");
    expect(desk().work[again].added).toMatchObject([{ from: "Q-10700" }]);
  });
});
