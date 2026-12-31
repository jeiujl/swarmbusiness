import { describe, expect, it } from "vitest";
import { heldBack } from "@/components/inbox/run/questions";
import { aboutQuote, afterNo, answerFirst, answerLabel, isUndecided, leavesQueue, outcomeOf, quoteNamed, quotesNamed, stepsAfter } from "@/lib/named-quote";
import type { Quote } from "@/lib/types";
import { at, event, filed, KETTLE, line, NOW } from "./export-fixtures";
import { makeOrder, type LineSpec, type OrderSpec } from "./make-orders";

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

  it("is told by the subject as well", () => {
    const open = makeOrder("RFQ-1", { title: "Re: Quote Q-10432 from Pecatonica Supply Co.", text: "PO 5512\n\nThanks,\nMike" });
    expect(quoteNamed(open, others)?.id).toBe("Q-10432");
  });

  it("finds all of them", () => {
    const open = makeOrder("RFQ-1", { text: "Cancel Q-10432 and go ahead with Q-10433" });
    expect(quotesNamed(open, others).map(({ id }) => id)).toEqual(["Q-10433", "Q-10432"]);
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

/** What was quoted: 3 of one item. */
const GOODS = { lines: [line(1, { skuId: "TST-PLAIN1", mpn: "PLAIN1", qty: 3 })] };
const sent = filed("Q-10432", at(1, 12), { ...GOOD, ...GOODS }, event("sent", at(1, 13)));
const won = filed("Q-10432", at(1, 12), { ...GOOD, ...GOODS }, event("sent", at(1, 13)), event("won", at(1, 14)));
const lost = filed("Q-10432", at(1, 12), { ...GOOD, ...GOODS }, event("sent", at(1, 13)), event("lost", at(1, 14)));
const wrote = (text: string, lines?: LineSpec[], more: OrderSpec = {}) => makeOrder("P-1", { text, lines, ...more });
const QUOTED: LineSpec[] = [{ qty: 3, text: "3 PLAIN1" }];
const OTHER: LineSpec[] = [{ mpn: "PLAIN2", qty: 5, text: "5 PLAIN2" }];

describe("what their words call for", () => {
  it("is what closes the quote, but never where something changes", () => {
    expect(stepsAfter("yes", sent, NOW)).toEqual(["won"]);
    expect(stepsAfter("no", sent, NOW)).toEqual(["lost"]);
    expect(stepsAfter("changes", sent, NOW)).toEqual(["revise", "won"]);
    expect(stepsAfter("asks", sent, NOW)).toEqual(["won", "lost"]);
  });

  it("is nothing that is on file already", () => {
    expect(stepsAfter("yes", won, NOW)).toEqual([]);
    expect(stepsAfter("no", won, NOW)).toEqual(["lost"]);
    expect(stepsAfter("no", lost, NOW)).toEqual([]);
    expect(stepsAfter("changes", won, NOW)).toEqual(["revise"]);
    expect(stepsAfter("asks", lost, NOW)).toEqual([]);
  });

  it("stops an order only where there is one", () => {
    expect(afterNo(sent, NOW)).toBe("Nobody has ordered it yet, so there is nothing to stop.");
    expect(afterNo(won, NOW)).toBe("It is an order by now, and goes on until somebody stops it.");
    expect(afterNo({ ...won, events: [...won.events, event("released", at(1, 14, 12))] }, NOW)).toBe(
      "It is an order, and went to the ERP on Jan 14. It goes on there until somebody stops it.",
    );
    expect(afterNo(lost, NOW)).toBe("Quote Q-10432 is marked as lost, so nothing goes on.");
  });
});

describe("in the inbox", () => {
  const label = (open: ReturnType<typeof wrote>, quotes: Quote[] = [sent]) => answerLabel(open, quotes);

  it("a message is called what it says", () => {
    expect(label(wrote("Go ahead with Q-10432. PO 5512"))).toEqual({ label: "Said yes", detail: "\u201cGo ahead with Q-10432.\u201d" });
    expect(label(wrote("Please cancel Q-10432, we went elsewhere."))?.label).toBe("Called off");
    expect(label(wrote("Q-10432 looks good but skip the gfis"))?.label).toBe("Wants changes");
    expect(label(wrote("Is Q-10432 still good?"))).toEqual({ label: "Names a quote", detail: "\u201cIs Q-10432 still good?\u201d" });
  });

  it("and by its parts when it only mentions a quote beside them", () => {
    expect(label(wrote("Is Q-10432 still good? And 5 PLAIN2", OTHER))).toBeNull();
    expect(label(wrote("5 PLAIN2 please", OTHER))).toBeNull();
  });
});

describe("what comes first when a message answers a quote", () => {
  const first = (open: ReturnType<typeof wrote>, quotes: Quote[] = [sent]) => {
    const found = answerFirst(open, quotes, NOW);
    return found && [found.answer.quote.id, found.answer.kind, found.steps];
  };

  it("is the answer, with and without parts beside it", () => {
    expect(first(wrote("Go ahead with Q-10432. PO 5512"))).toEqual(["Q-10432", "yes", ["won"]]);
    expect(first(wrote("Please cancel Q-10432"))).toEqual(["Q-10432", "no", ["lost"]]);
    expect(first(wrote("Go ahead with Q-10432, but add 5 PLAIN2", OTHER))).toEqual(["Q-10432", "changes", ["revise", "won"]]);
  });

  it("is never to file the same goods again", () => {
    expect(first(wrote("Q-10432\n3 PLAIN1", QUOTED))).toEqual(["Q-10432", "asks", ["won", "lost"]]);
    // Marked by phone, and then the paper comes in.
    expect(first(wrote("Q-10432\n3 PLAIN1", QUOTED), [won])).toEqual(["Q-10432", "asks", []]);
    // What the quote leaves out is on our paper as well.
    const skipped = { ...sent, notQuoted: [{ text: "35/5 440 round", reason: "We do not stock this." }] };
    expect(first(wrote("Q-10432\n3 PLAIN1\n35/5 440 round", [...QUOTED, { mpn: null, text: "35/5 440 round" }]), [skipped])).toEqual(["Q-10432", "asks", ["won", "lost"]]);
  });

  it("is what they want now, when that is something else", () => {
    expect(first(wrote("Is Q-10432 still good? And 5 PLAIN2", OTHER))).toBeNull();
    expect(first(wrote("As on Q-10432, but 4 PLAIN1", [{ qty: 4, text: "4 PLAIN1" }]), [won])).not.toEqual(["Q-10432", "asks", []]);
  });

  it("is nothing where the answer is on file, or the order is filed or out of the queue", () => {
    expect(first(wrote("Go ahead with Q-10432. PO 5512"), [won])).toBeNull();
    expect(first(wrote("Is Q-10432 still good?"))).toBeNull();
    expect(first(wrote("Go ahead with Q-10432", undefined, { work: { setAside: true } }))).toBeNull();
    expect(first(wrote("Go ahead with Q-10432\n5 PLAIN2", OTHER, { work: { approved: true, quoteId: "Q-1" } }))).toBeNull();
  });

  it("is one quote after the other when they answer several", () => {
    const both = wrote("Cancel Q-10432 and go ahead with Q-10433");
    const other = filed("Q-10433", at(1, 13), GOOD);
    expect(first(both, [other, sent])).toEqual(["Q-10433", "yes", ["won"]]);
    expect(first(both, [{ ...other, events: [...other.events, event("won", at(1, 14))] }, sent])).toEqual(["Q-10432", "no", ["lost"]]);
  });
});

describe("a message that was answered", () => {
  const leaves = (open: ReturnType<typeof wrote>, step: "won" | "lost" | "revise", quotes: Quote[] = [sent]) => leavesQueue(open, quotes, NOW, "Q-10432", step);

  it("leaves the queue when that was all there was in it", () => {
    expect(leaves(wrote("Go ahead with Q-10432. PO 5512"), "won")).toBe(true);
    expect(leaves(wrote("Please cancel Q-10432"), "lost")).toBe(true);
    expect(leaves(wrote("Q-10432\n3 PLAIN1", QUOTED), "won")).toBe(true);
    // What they want changed goes along to the revision.
    expect(leaves(wrote("Go ahead with Q-10432, but add 5 PLAIN2", OTHER), "revise")).toBe(true);
  });

  it("stays while something in it is still to do", () => {
    expect(leaves(wrote("Go ahead with Q-10432, but add 5 PLAIN2", OTHER), "won")).toBe(false);
    expect(leaves(wrote("Cancel Q-10432. Please quote 5 PLAIN2", OTHER), "lost")).toBe(false);
    expect(leaves(wrote("Cancel Q-10432 and go ahead with Q-10433"), "lost", [filed("Q-10433", at(1, 13), GOOD), sent])).toBe(false);
  });

  it("is called by what became of it", () => {
    expect(outcomeOf(wrote("Go ahead with Q-10432. PO 5512"), [won], NOW)).toBe("Order for Q-10432");
    expect(outcomeOf(wrote("Please cancel Q-10432"), [lost], NOW)).toBe("Called off Q-10432");
    expect(outcomeOf(wrote("Go ahead with Q-10432, but skip the gfis"), [sent], NOW)).toBe("Changes to Q-10432");
    // Nobody has written the yes down, so it is no order yet.
    expect(outcomeOf(wrote("Go ahead with Q-10432. PO 5512"), [sent], NOW)).toBeNull();
    expect(outcomeOf(wrote("Thanks for lunch"), [won], NOW)).toBeNull();
  });
});

describe("in the morning run", () => {
  it("does not start out ticked, so nothing is filed a second time", () => {
    const open = makeOrder("RFQ-1", { text: "go ahead with Q-10432, 3 PLAIN1", lines: [{}] });
    expect(heldBack(open, [], [sent])).toEqual({ label: "Said yes", detail: "\u201cgo ahead with Q-10432, 3 PLAIN1\u201d" });
    expect(heldBack(makeOrder("RFQ-1", { text: "3 PLAIN1. When does Q-10432 ship?", lines: [{}] }), [], others)).toEqual({ label: "Names a quote", detail: "Q-10432 is on file already" });
    expect(heldBack(open, [], [])).toBeNull();
  });
});
