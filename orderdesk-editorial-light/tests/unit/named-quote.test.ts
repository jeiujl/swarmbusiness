import { describe, expect, it } from "vitest";
import { heldBack } from "@/components/inbox/run/questions";
import { aboutQuote, isUndecided, quoteNamed } from "@/lib/named-quote";
import type { Quote } from "@/lib/types";
import { at, event, filed, KETTLE, NOW } from "./export-fixtures";
import { makeOrder } from "./make-orders";

const GOOD = { validUntil: at(1, 30) };
const quote = filed("Q-10432", at(1, 12), GOOD);
const others = [filed("Q-10433", at(1, 13)), quote, filed("Q-10440", at(1, 11), { formerIds: ["Q-10421"] })];
const named = (text: string, quotes: Quote[] = others) => quoteNamed(makeOrder("RFQ-1", { text }), quotes)?.id ?? null;

describe("a request that names a quote we have on file", () => {
  it.each([
    "Go ahead with Q-10432",
    "q10432 looks good",
    "Re: Quote Q-10432 from Pecatonica Supply",
    "Your quote #10432, please send it all",
    "quotation no. 10432 is approved",
    "On Tue, Renee wrote:\n> Quote Q-10432\n> 1. QO120",
  ])("is told by the number: %s", (text) => {
    expect(named(text)).toBe("Q-10432");
  });

  it.each([
    "Go ahead with Q-99999",
    "PO 10432, ship it",
    "2 of the SQ-10432",
    "part Q-10432-B",
    "please quote 10 432 ft of wire",
    "12 QO120",
  ])("is not made up: %s", (text) => {
    expect(named(text)).toBeNull();
  });

  it("finds a quote that has another number by now, and takes the newest of several", () => {
    expect(named("go ahead with Q-10421")).toBe("Q-10440");
    expect(named("Q-10432 or rather Q-10433")).toBe("Q-10433");
  });

  it("does not mean the quote that was made of it", () => {
    const open = makeOrder("RFQ-1", { text: "This is Q-10432", work: { approved: true, quoteId: "Q-10432" } });
    expect(quoteNamed(open, others)).toBeNull();
    expect(named("This is Q-10432", [{ ...quote, rfqId: "RFQ-1" }])).toBeNull();
  });
});

describe("what is said about that quote", () => {
  const says = (one: Quote, accountId = one.customer.id) => aboutQuote(one, accountId, NOW).replace(/\$[\d,]+\.\d\d/, "$1");
  const sent = event("sent", at(1, 13));

  it("is where it stands", () => {
    expect(says(quote)).toBe("quote Q-10432, $1, not marked as sent");
    expect(says(filed("Q-10432", at(1, 12), GOOD, sent))).toBe("quote Q-10432, $1, sent on Jan 13");
    expect(says(filed("Q-10432", at(1, 12), GOOD, sent, event("won", at(1, 14))))).toBe("quote Q-10432, $1, marked as won");
    expect(says(filed("Q-10432", at(1, 2), { validUntil: at(1, 10) }, sent))).toBe("quote Q-10432, $1, good through Jan 10");
  });

  it("is also whose it is, when somebody else asks", () => {
    expect(says(filed("Q-10432", at(1, 12), { ...GOOD, customer: KETTLE }), "C-1")).toBe(
      "quote Q-10432 for Kettle Valley Refrigeration, $1, not marked as sent",
    );
  });

  it("leaves a yes open until somebody said yes or no", () => {
    expect(isUndecided(quote, NOW)).toBe(true);
    expect(isUndecided(filed("Q-10432", at(1, 2), { validUntil: at(1, 10) }), NOW)).toBe(true);
    expect(isUndecided(filed("Q-10432", at(1, 12), GOOD, event("lost", at(1, 13))), NOW)).toBe(false);
  });
});

describe("in the morning run", () => {
  it("does not start out ticked, so nothing is filed a second time", () => {
    const open = makeOrder("RFQ-1", { text: "go ahead with Q-10432, 3 PLAIN1", lines: [{}] });
    expect(heldBack(open, [], others)).toEqual({ label: "Names a quote", detail: "Q-10432 is on file already" });
    expect(heldBack(open, [], [])).toBeNull();
  });
});
