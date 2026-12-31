import { describe, expect, it } from "vitest";
import { briefOf, choicesFor, GROUP_LABEL, heldBack, questionList, suggestionFor, wordingOf } from "@/components/inbox/run/questions";
import { answerOn, byNextToDo, groupLabel, groupOf, standingDetail, standingLabel } from "@/lib/inbox";
import { aboutQuote, afterNo, answerFirst, answerHeading, answerLabel, answersIn, leavesQueue, outcomeOf, quoteNamed, quotesNamed, stepsAfter } from "@/lib/named-quote";
import { settledAs } from "@/lib/quotes";
import type { Quote } from "@/lib/types";
import { at, COUNTER, event, filed, KETTLE, line, NOW } from "./export-fixtures";
import { makeOrder, makeRow, RENEE, type LineSpec, type OrderSpec } from "./make-orders";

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

  it("says which year where that is not plain", () => {
    const old = { validUntil: new Date(2025, 2, 3, 17).toISOString() };
    const longAgo = event("sent", new Date(2025, 1, 3, 12).toISOString());
    expect(says(filed("Q-10432", new Date(2025, 1, 2, 12).toISOString(), old, longAgo))).toBe("quote Q-10432, $1, good through Mar 3, 2025");
  });

  it("is also whose it is, when somebody else asks", () => {
    expect(says(filed("Q-10432", at(1, 12), { ...GOOD, customer: KETTLE }), "C-1")).toBe(
      "quote Q-10432 for Kettle Valley Refrigeration, $1, not marked as sent",
    );
    expect(says(filed("Q-10432", at(1, 12), { ...GOOD, customer: COUNTER, contact: "Theo Lindgren" }), "C-1")).toBe(
      "quote Q-10432 for Theo Lindgren, $1, not marked as sent",
    );
  });

  it("leaves a yes open until somebody said yes or no", () => {
    expect(settledAs(quote)).toBeNull();
    expect(settledAs(filed("Q-10432", at(1, 2), { validUntil: at(1, 10) }))).toBeNull();
    expect(settledAs(filed("Q-10432", at(1, 12), GOOD, event("lost", at(1, 13))))).toBe("lost");
    expect(settledAs(filed("Q-10432", at(1, 12), GOOD, event("won", at(1, 13)), event("revised", at(1, 14))))).toBeNull();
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
    expect(stepsAfter("yes", sent)).toEqual(["won"]);
    expect(stepsAfter("no", sent)).toEqual(["lost"]);
    expect(stepsAfter("changes", sent)).toEqual(["revise", "won"]);
    expect(stepsAfter("asks", sent)).toEqual(["won", "lost"]);
  });

  it("is nothing that is on file already", () => {
    expect(stepsAfter("yes", won)).toEqual([]);
    expect(stepsAfter("no", won)).toEqual(["lost"]);
    expect(stepsAfter("no", lost)).toEqual([]);
    expect(stepsAfter("changes", won)).toEqual(["revise"]);
    expect(stepsAfter("asks", lost)).toEqual([]);
  });

  it("stops an order only where there is one", () => {
    expect(afterNo(sent, NOW)).toBe("Nobody has ordered it yet, so there is nothing to stop.");
    expect(afterNo(won, NOW)).toBe("It is an order by now, and goes on until somebody stops it.");
    const inErp = { ...won, events: [...won.events, event("released", at(1, 14, 12))] };
    expect(afterNo(inErp, NOW)).toBe("It is an order, and went to the ERP on Jan 14. It goes on there until somebody stops it.");
    expect(afterNo(inErp, new Date(2028, 0, 12))).toContain("went to the ERP on Jan 14, 2027.");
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

  it("and by its parts again once the answer is on file", () => {
    const more = wrote("Cancel Q-10432. Please quote 5 PLAIN2", OTHER);
    expect(label(more)?.label).toBe("Called off");
    expect(label(more, [lost])).toBeNull();
    expect(label(wrote("Go ahead with Q-10432"), [won])?.label).toBe("Said yes");
  });

  it("and is no chatter where the quote is not on file here", () => {
    const poAlone = wrote("PO 5512, thanks");
    poAlone.result.header.po = { value: "5512", span: { start: 0, end: 7 } };
    expect(answerOn(wrote("Go ahead with Q-10432. PO 5512"), "todo", [])).toEqual({ label: "Said yes", detail: "Q-10432 is not on file here" });
    expect(answerOn(wrote("Is Q-10432 still good?"), "todo", [])).toEqual({ label: "Names a quote", detail: "Q-10432 is not on file here" });
    expect(answerOn(poAlone, "todo", [])).toEqual({ label: "Sends a PO", detail: "\u201cPO 5512, thanks\u201d" });
    expect(answerOn(wrote("Thanks!"), "todo", [])).toBeNull();
    // Parts in it are what it is about, and an order called off has words of its own.
    expect(answerOn(wrote("Go ahead with Q-10432 and add 5 PLAIN2", OTHER), "todo", [])).toBeNull();
    expect(answerOn(wrote("Please cancel Q-10432"), "todo", [])).toBeNull();
  });

  it("and is not called no request when somebody puts it away", () => {
    expect(answerOn(wrote("Go ahead with Q-10432"), "aside", [])).toEqual({ label: "Set aside", detail: "" });
    expect(answerOn(wrote("Please cancel Q-10432"), "aside", [])).toEqual({ label: "Set aside", detail: "" });
    expect(answerOn(wrote("Please cancel PO 77812"), "aside", [])).toEqual({ label: "Set aside", detail: "" });
    expect(answerOn(wrote("Thanks!"), "aside", [])).toBeNull();
  });

  it("is never called ready when it is the goods of a quote once more", () => {
    expect(label(wrote("Q-10432\n3 PLAIN1", QUOTED))).toEqual({ label: "Names a quote", detail: "These are its goods" });
  });

  it("stands above everything else that is to do, under a name of its own", () => {
    const row = (id: string, text: string, spec: OrderSpec = {}) => {
      const made = makeRow(id, { text, ...spec });
      return { ...made, answer: answerLabel(made.open!, [sent]) };
    };
    const urgent = row("RFQ-1", "2 PLAIN2, unit down", { lines: OTHER, rush: "unit down", hoursAgo: 9 });
    const yes = row("RFQ-2", "Go ahead with Q-10432. PO 5512", { hoursAgo: 1 });
    const thanks = row("RFQ-3", "Thanks for the help", { hoursAgo: 20 });
    expect([thanks, urgent, yes].sort(byNextToDo(NOW)).map(({ id }) => id)).toEqual(["RFQ-2", "RFQ-1", "RFQ-3"]);
    expect(groupLabel(groupOf(yes, NOW), [yes], NOW)).toBe("Answers to a quote");
    expect([standingLabel(yes), standingDetail(yes)]).toEqual(["Said yes", "\u201cGo ahead with Q-10432.\u201d"]);
    const away = { ...yes, standing: "aside" as const, answer: { label: "Order for Q-10432", detail: "" } };
    expect([standingLabel(away), standingDetail(away)]).toEqual(["Order for Q-10432", null]);
    expect(standingLabel({ ...away, answer: null })).toBe("Not a request");
  });
});

describe("the heading of such a message", () => {
  const heading = (text: string, po?: string) => {
    const [answer] = answersIn(wrote(text), [sent]);
    return answerHeading(answer, po);
  };

  it("says what they said, and brings the PO along", () => {
    expect(heading("Go ahead with Q-10432. PO 5512", "5512")).toBe("They said yes to Q-10432, PO 5512");
    expect(heading("Go ahead with Q-10432.")).toBe("They said yes to Q-10432");
    expect(heading("Please cancel Q-10432", "5512")).toBe("They said no to Q-10432");
    expect(heading("Q-10432 looks good but skip the gfis")).toBe("They want changes to Q-10432");
    expect(heading("Is Q-10432 still good?")).toBe("They ask about Q-10432");
    expect(heading("Q-10432")).toBe("They name Q-10432");
  });
});

describe("what comes first when a message answers a quote", () => {
  const first = (open: ReturnType<typeof wrote>, quotes: Quote[] = [sent]) => {
    const found = answerFirst(open, quotes);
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
    // A quote we lost is nobody's order, so there is nothing to file twice.
    expect(first(wrote("Q-10432\n3 PLAIN1", QUOTED), [lost])).toBeNull();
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
  const leaves = (open: ReturnType<typeof wrote>, step: "won" | "lost" | "revise", quotes: Quote[] = [sent]) => leavesQueue(open, quotes, "Q-10432", step);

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
    expect(outcomeOf(wrote("Go ahead with Q-10432. PO 5512"), [won])).toBe("Order for Q-10432");
    expect(outcomeOf(wrote("Please cancel Q-10432"), [lost])).toBe("Called off Q-10432");
    expect(outcomeOf(wrote("Go ahead with Q-10432, but skip the gfis"), [sent])).toBe("Changes to Q-10432");
    // Nobody has written the yes down, so it is no order yet. It is an answer all the same.
    expect(outcomeOf(wrote("Go ahead with Q-10432. PO 5512"), [sent])).toBe("Set aside");
    expect(outcomeOf(wrote("Is Q-10432 still good?"), [sent])).toBeNull();
    expect(outcomeOf(wrote("Thanks for lunch"), [won])).toBeNull();
  });
});

describe("in the morning run", () => {
  it("does not start out ticked, so nothing is filed a second time", () => {
    const open = makeOrder("RFQ-1", { text: "go ahead with Q-10432, 3 PLAIN1", lines: [{}] });
    expect(heldBack(open, [], [sent])).toEqual({ label: "Said yes", detail: "\u201cgo ahead with Q-10432, 3 PLAIN1\u201d" });
    expect(heldBack(makeOrder("RFQ-1", { text: "3 PLAIN1. When does Q-10432 ship?", lines: [{}] }), [], others)).toEqual({ label: "Names a quote", detail: "Q-10432 is on file already" });
    expect(heldBack(open, [], [])).toBeNull();
  });

  const asked = (text: string, quotes: Quote[] = [sent]) => {
    const open = wrote(text);
    const po = /PO (\d+)/.exec(text);
    if (po) open.result.header.po = { value: po[1], span: { start: 0, end: 0 } };
    const [question] = questionList([open], [], RENEE, quotes);
    const choices = choicesFor(question, RENEE, quotes);
    return { ...wordingOf(question, quotes), brief: briefOf(question, quotes), labels: choices.map(({ label }) => label), first: choices[0].act.do, suggested: suggestionFor(question, RENEE, quotes) };
  };

  it("is called what it is, and closed with the button for it", () => {
    expect(asked("Go ahead with Q-10432, PO 5512")).toEqual({
      title: "They said yes to Q-10432, PO 5512",
      words: "Go ahead with Q-10432, PO 5512",
      detail: null,
      brief: "They said yes to Q-10432, PO 5512",
      labels: ["Mark as won", "Write back", "Keep it in the inbox"],
      first: "close",
      suggested: null,
    });
    expect(asked("Please cancel Q-10432").labels).toEqual(["Mark as lost", "Write back", "Keep it in the inbox"]);
    expect(asked("Q-10432 looks good but skip the gfis").labels).toEqual(["Revise the quote", "Write back", "Keep it in the inbox"]);
  });

  it("is answered first where they ask about it, and never taken for chatter", () => {
    const { labels, first, suggested } = asked("Can I still cancel Q-10432?");
    expect(labels).toEqual(["Write back", "Mark as won", "Mark as lost", "Keep it in the inbox"]);
    expect([first, suggested]).toEqual(["reply", null]);
  });

  it("stands under a heading of its own, before the parts", () => {
    const list = questionList([wrote("Thanks!"), wrote("Go ahead with Q-10432")], [], RENEE, [sent]);
    expect(list.map(({ group }) => GROUP_LABEL[group])).toEqual(["Answers to a quote", "No parts in the message"]);
  });

  it("is written back to first where the quote is not on file here", () => {
    expect(asked("Go ahead with Q-10432, PO 5512", [])).toEqual({
      title: "They said yes to Q-10432, PO 5512",
      words: "Go ahead with Q-10432, PO 5512",
      detail: "No quote on file here goes by that number. Look for it in the ERP, or ask them to send it.",
      brief: "They said yes to Q-10432, PO 5512",
      labels: ["Write back", "Keep it in the inbox", "Set the message aside"],
      first: "reply",
      suggested: null,
    });
    const list = questionList([wrote("Thanks!"), wrote("Go ahead with Q-10432")], [], RENEE, []);
    expect(list.map(({ group }) => GROUP_LABEL[group])).toEqual(["Answers to a quote", "No parts in the message"]);
  });

  it("leaves the queue where the answer is on file", () => {
    expect(asked("Go ahead with Q-10432, PO 5512", [won]).labels).toEqual(["Set the message aside", "Write back", "Keep it in the inbox"]);
  });
});
