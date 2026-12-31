import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  acceptableGroups,
  choicesFor,
  beforeAnyIsReady,
  goingOut,
  heldBack,
  isGoing,
  leaveItOff,
  needsALook,
  nextOpen,
  questionList,
  questionsLeft,
  resultOf,
  sameAgain,
  sortOut,
  suggestionFor,
  takenFor,
  typedChoice,
  unanswered,
  whyNothing,
  wordingOf,
  type RunQuestion,
} from "@/components/inbox/run/questions";
import { pastOrders } from "@/lib/repeat";
import type { OpenOrder } from "@/lib/store";
import type { Person } from "@/lib/types";
import { DALE, makeOrder, RENEE, type LineSpec, type OrderSpec } from "./make-orders";

const WAITING = {
  price: 11,
  exception: { price: 11, reason: "Match a quote", askedBy: "Renee", askedAt: "", status: "waiting" as const },
};
const STAND_IN = { skuId: "TST-PLAIN1", grade: "direct" as const, note: "Same frame.", reason: "Short", blocked: false };

const orders = (...specs: OrderSpec[]): OpenOrder[] => specs.map((spec, i) => makeOrder(`RFQ-${i + 1}`, spec));
const brief = (list: RunQuestion[]) => list.map(({ docId, view, kind }) => `${docId} ${view?.line.id ?? "-"} ${kind}`);
const labels = (question: RunQuestion, me = RENEE) => choicesFor(question, me).map(({ label }) => label);

const busy = orders(
  { lines: [{ asked: 11, qty: 5 }, { mpn: null, text: "2 widgets" }, { mpn: "SHORT1", qty: 10, substitute: STAND_IN }] },
  { lines: [{ mpn: "PLAIN2", band: "low", alternatives: ["PLAIN1"] }, { qty: 3 }] },
  { text: "Thanks for the quick turnaround\n\nMike" },
  { lines: [{ asked: 11 }], work: { decisions: { L1: WAITING } } },
);

describe("the questions of a run", () => {
  it("are grouped: which item, then stock, price, what we do not carry, and messages without parts", () => {
    expect(brief(questionList(busy, [], RENEE))).toEqual([
      "RFQ-2 L1 match",
      "RFQ-1 L3 stock",
      "RFQ-1 L1 price",
      "RFQ-1 L2 no-match",
      "RFQ-3 - empty",
    ]);
  });

  it("leave a rep's own ask alone, and put it to a manager", () => {
    expect(brief(questionList(busy, [], DALE))).toContain("RFQ-4 L1 allow");
  });

  it("do not ask about stock or price of an item that may be the wrong one", () => {
    const [open] = orders({ lines: [{ mpn: "SHORT1", qty: 10, asked: 5, band: "low" }] });
    expect(brief(questionList([open], [], RENEE))).toEqual(["RFQ-1 L1 match"]);
  });

  it("are none for orders that are filed or set aside", () => {
    const lines = [{ asked: 11 }];
    expect(questionList(orders({ lines, work: { approved: true } }, { lines, work: { setAside: true } }), [], RENEE)).toEqual([]);
  });

  it("go on with the next open one and start over at the top", () => {
    const list = questionList(busy, [], RENEE);
    expect(nextOpen(list, list[0].id)).toBe(list[1]);
    expect(nextOpen(list, list.at(-1)!.id)).toBe(list[0]);
    expect(nextOpen(list, null)).toBe(list[0]);
    expect(nextOpen([list[0]], list[0].id)).toBe(list[0]);
    expect(nextOpen([], null)).toBeNull();
  });
});

describe("the answers on offer", () => {
  const find = (kind: string, me = RENEE, from = busy) => questionList(from, [], me).find((q) => q.kind === kind)!;

  it("name the items a line could be, with what tells them apart and what each would cost", () => {
    const [first, second] = choicesFor(find("match"), RENEE);
    expect(first).toMatchObject({ item: { mpn: "PLAIN2" }, confidence: 50, said: "PLAIN2" });
    expect(first.after!.unitPrice).toBeGreaterThan(second.after!.unitPrice);
  });

  it("start with the stand-in when we are short, and with the wait when they want no substitutes", () => {
    expect(wordingOf(find("stock"))).toEqual({
      title: "SHORT1 is 8 short",
      detail: "All branches together have 2 of the 10. The vendor takes 4 days for the rest.",
    });
    expect(choicesFor(find("stock"), RENEE).map(({ id }) => id)).toEqual(["sub:TST-PLAIN1", "late"]);
    expect(labels(find("stock"))[1]).toBe("Send 2 now and 8 in 4 days");

    const refused = orders({ lines: [{ mpn: "SHORT1", qty: 10, noSubs: true, substitute: { ...STAND_IN, blocked: true } }] });
    expect(choicesFor(find("stock", RENEE, refused), RENEE).map(({ id }) => id)).toEqual(["late", "sub:TST-PLAIN1"]);
  });

  it("hold the price at the floor first, and say what that keeps", () => {
    const question = find("price");
    expect(wordingOf(question)).toEqual({
      title: "They want PLAIN1 at $11.00",
      detail: "Our floor is $12.35, 19.0% margin.",
    });
    const [hold] = choicesFor(question, RENEE);
    expect(hold.label).toBe("Hold at $12.35");
    expect(hold.keeps).toBeCloseTo(6.75, 5);
    expect(labels(question)).toEqual([
      "Hold at $12.35",
      "Hold at $13.52",
      "Ask Dale Brandt to approve $11.00",
      "Another price",
    ]);
    expect(labels(question, DALE)[2]).toBe("Approve $11.00");
  });

  it("do not offer to ask again for a price that was declined", () => {
    const declined = { ...WAITING, exception: { ...WAITING.exception, status: "declined" as const, decidedBy: "Dale Brandt", note: "Not at this volume." } };
    const question = find("price", RENEE, orders({ lines: [{ asked: 11 }], work: { decisions: { L1: declined } } }));
    expect(wordingOf(question)).toEqual({
      title: "Dale Brandt declined $11.00",
      detail: "“Not at this volume.” Our floor is $12.35, 19.0% margin.",
    });
    expect(choicesFor(question, RENEE).map(({ id }) => id)).toEqual(["floor", "usual", "type"]);
    // His no and his note stay on the line, whatever it is sold at.
    const changes = [...choicesFor(question, RENEE).slice(0, 2), typedChoice(question, 13, RENEE)!].map(({ act }) => act);
    expect(changes).toEqual([12.35, 13.52, 13].map((price) => ({ do: "decide", change: { price } })));
  });

  it("say of a message without parts only what is so, whatever else stands in it", () => {
    const offer = ["2x4 flat panel ........ $31.40 (MOQ 100)", "", "Our spring line is out."].join("\n");
    const [question] = questionList(orders({ text: offer, customerId: null }), [], RENEE);
    expect(wordingOf(question)).toEqual({ title: "Nothing here to quote", detail: "We read 2 lines, and none of them asks us for a part." });
    const [short] = questionList(orders({ text: "Thanks!" }), [], RENEE);
    expect(wordingOf(short).detail).toBe("We read 1 line, and it does not ask us for a part.");
  });

  it("announce the closest items only as far as there are any to pick from", () => {
    const near = { code: "no-match", severity: "stop", message: "Nothing in the catalog is quite this. The closest ones are listed." } as const;
    const details = [[], ["PLAIN1"], ["PLAIN1", "PLAIN2"], ["PLAIN1", "PLAIN2", "SHORT1"]].map((alternatives) => {
      const [question] = questionList(orders({ lines: [{ mpn: null, text: "2 widgets", alternatives, issues: [near] }] }), [], RENEE);
      return wordingOf(question).detail;
    });
    expect(details).toEqual([
      "Nothing in the catalog is quite this.",
      "Nothing in the catalog is quite this. The closest one is listed.",
      near.message,
      near.message,
    ]);
  });

  it("let a manager approve, decline, or approve another price", () => {
    const question = find("allow", DALE);
    expect(wordingOf(question).title).toBe("Renee asks to sell PLAIN1 at $11.00");
    expect(labels(question, DALE)).toEqual(["Approve $11.00", "Decline, and hold at $12.35", "Approve another price"]);
  });

  it("turn a typed price into the right thing: a price, an ask or a manager's yes", () => {
    const price = find("price");
    expect(typedChoice(price, 12.5, RENEE)).toMatchObject({ label: "Use $12.50", act: { do: "decide" } });
    expect(typedChoice(price, 11.8, RENEE)).toMatchObject({ label: "Ask for $11.80", act: { do: "ask", price: 11.8 } });
    expect(typedChoice(price, 11.8, DALE)).toMatchObject({ label: "Approve $11.80" });
    const allow = find("allow", DALE);
    expect(typedChoice(allow, 11.8, DALE)).toMatchObject({ act: { do: "answer", answer: { approved: true, granted: 11.8 } } });
    expect(typedChoice(allow, 13, DALE)).toMatchObject({ act: { do: "answer", answer: { approved: false }, hold: 13 } });
    expect(typedChoice(price, null, RENEE)).toBeNull();
    expect(typedChoice(price, 0, RENEE)).toBeNull();
  });

  it("tick a whole group only where the first choice is clear", () => {
    expect(needsALook(find("match"))).toBe("Two items fit about as well");
    expect(needsALook(find("price"))).toBeNull();
    expect(needsALook(find("allow", DALE))).toBe("Someone asked for this price");
  });
});

describe("saying yes to a whole group", () => {
  it("is offered where two or more take no more than a yes", () => {
    const unsaid: LineSpec = {
      mpn: null,
      text: "need 2 of these",
      issues: [{ code: "no-match", severity: "stop", message: "They do not say what they want here." }],
    };
    const twice = orders({ lines: [{ asked: 11 }, { asked: 11, mpn: "PLAIN2" }, unsaid] }, { lines: [unsaid] });
    expect(acceptableGroups(questionList(twice, [], RENEE), RENEE)).toEqual(["price"]);
    expect(acceptableGroups(questionList(busy, [], RENEE), RENEE)).toEqual([]);
  });

  it("keeps a message without parts for a person, and sets only chatter aside", () => {
    const texts = ["The switch you sent is cracked", "Do you deliver on Saturdays?", "[Picture in the message: IMG_2231.jpg]", "Thanks, got it."];
    const [broken, question, picture, thanks] = questionList(orders(...texts.map((text) => ({ text, customerId: null }))), [], RENEE);
    expect(labels(broken)).toEqual(["Write back", "Keep it in the inbox", "It is not a request"]);
    expect(labels(question)).toEqual(["Write back", "Keep it in the inbox", "It is not a request"]);
    expect(labels(picture)).toEqual(["Ask what they need", "Keep it in the inbox", "It is not a request"]);
    expect(labels(thanks)).toEqual(["It is not a request", "Write back", "Keep it in the inbox"]);
    expect([broken, question, picture, thanks].map((one) => suggestionFor(one, RENEE)?.id ?? null)).toEqual([null, null, null, "aside"]);
    expect(acceptableGroups([broken, question, picture, thanks], RENEE)).toEqual([]);
  });

  it("says what such a message is about", () => {
    const said = (text: string) => wordingOf(questionList(orders({ text }), [], RENEE)[0]);
    expect(said("Do you deliver on Saturdays?")).toEqual({
      title: "They ask you something",
      words: "Do you deliver on Saturdays?",
      detail: "There is nothing to quote in it, but they wait for an answer.",
    });
    expect(said("[Picture in the message: IMG_2231.jpg]").title).toBe("There is a picture in this message");
    expect(said("[Picture in the message: IMG_2231.jpg]").detail).toMatch(/^We do not read pictures/);
  });

  it("says what is not certain about a line, and what it was taken for", () => {
    const unsure = { code: "qty-unclear", severity: "check", message: "No quantity given, so this is set to 1." } as const;
    const list = questionList(orders({ lines: [{ issues: [unsure] }, { mpn: "PLAIN2", qty: 3, band: "check" }] }), [], RENEE);
    expect(list.map((question) => takenFor(question, suggestionFor(question, RENEE)!))).toEqual([
      { item: expect.objectContaining({ mpn: "PLAIN1" }), qty: "1 EA", doubt: unsure.message },
      { item: expect.objectContaining({ mpn: "PLAIN2" }), qty: "3 EA", doubt: "Check that this is the right item." },
    ]);
  });
});

describe("where the orders of a run stand", () => {
  it("counts as going out what the press on the button files, and nothing else", () => {
    const all = orders({ lines: [{}] }, { customerId: "C-3", lines: [{}] }, { customerId: null, lines: [{}] }, { lines: [{ asked: 11 }] });
    const list = questionList(all, [], RENEE);
    const ids = (ticks: Record<string, boolean>) => goingOut(sortOut(all).ready, ticks, list).map(({ doc }) => doc.id);
    expect(ids({})).toEqual(["RFQ-1"]);
    expect(ids({ "RFQ-1": false, "RFQ-2": true, "RFQ-3": true })).toEqual(["RFQ-2", "RFQ-3"]);
  });

  it("says why an order has nothing to quote: no parts in it is not the same as every line left off", () => {
    const off = { decisions: { L1: { removed: true } } };
    const all = orders({ text: "Thanks!" }, { text: "Two cartons came crushed yesterday" }, { lines: [{}], work: off }, { lines: [{ mpn: null, text: "2 widgets" }] });
    expect(all.map((order) => whyNothing(order))).toEqual(["No parts in it", "They wait to hear from you", "Every line is left off", "Nothing in it that we carry"]);
  });

  it("says what an order that is not ready waits for: an answer, a manager, or nothing at all", () => {
    const asked = { lines: [{ asked: 11 }], work: { decisions: { L1: WAITING } } };
    const said = (me: Person, ...specs: OrderSpec[]) => beforeAnyIsReady(sortOut(orders(...specs)), me);
    expect(said(RENEE, { lines: [{ asked: 11 }] }, asked)).toBe("Answer what is open below, and it comes here.");
    expect(said(RENEE, asked)).toBe("It waits for a manager's answer, and comes here after that.");
    expect(said(RENEE, asked, asked)).toBe("They wait for a manager's answer, and come here after that.");
    expect(said(DALE, asked)).toBe("Answer what is open below, and it comes here.");
    expect(said(RENEE, { text: "Thanks for the help" })).toBe("There is nothing in them to quote.");
  });

  it("says in the first step already what keeps an order from going out", () => {
    const all = orders({ lines: [{}] }, { customerId: "C-3", lines: [{}] }, { text: "Thanks for the help" }, { lines: [{ asked: 11 }] });
    const list = questionList(all, [], RENEE);
    const said = all.map((order) => resultOf(order, list.filter(({ docId }) => docId === order.doc.id)));
    expect(said).toEqual([
      { words: "Everything settled", settled: true },
      { words: "On credit hold", settled: false },
      { words: "No parts in it", settled: false },
      { words: "1 under the floor", settled: false },
    ]);
  });

  it("does not send out one that wants attention, unless somebody ticks it", () => {
    const [plain, held, stranger] = orders({ lines: [{}] }, { customerId: "C-3", lines: [{}] }, { customerId: null, lines: [{}] });
    const going = (ticks: Record<string, boolean>) => [plain, held, stranger].filter((open) => isGoing(open, ticks, [])).map(({ doc }) => doc.id);
    expect(going({})).toEqual(["RFQ-1"]);
    expect(going({ "RFQ-1": false, "RFQ-2": true })).toEqual(["RFQ-2"]);
  });

  it("does not send out one whose open question may be most of it, until that is answered", () => {
    const earlier = { code: "no-match", severity: "stop", message: "This is an order from before. Pick which one." } as const;
    const file = { code: "no-match", severity: "stop", message: "We could not read po.xls. The order may be in it." } as const;
    const all = orders(
      { lines: [{}, { mpn: null, text: "same as last time", issues: [earlier] }] },
      { lines: [{}, { mpn: null, text: "po.xls", issues: [file] }] },
      { lines: [{}, { mpn: null, text: "2 widgets" }] },
    );
    const open = questionList(all, [], RENEE);
    expect(all.map((order) => heldBack(order, open))).toEqual([
      { label: "Not answered", detail: "\u201csame as last time\u201d may be most of the order" },
      { label: "Not answered", detail: "\u201cpo.xls\u201d may be most of the order" },
      null,
    ]);
    expect(all.map((order) => isGoing(order, {}, open))).toEqual([false, false, true]);
    expect(isGoing(all[0], { "RFQ-1": true }, open)).toBe(true);
    const answered = open.map((question) => ({ ...question, answer: { text: "Asked on the quote" } }) as unknown as RunQuestion);
    expect(all.map((order) => isGoing(order, {}, answered))).toEqual([true, true, true]);
  });

  it("counts only the questions of the orders that are still open", () => {
    // The part we do not carry is still a question, on an order that can go out without it.
    const all = orders({ lines: [{}, { mpn: null }] }, { lines: [{ asked: 11 }, { asked: 11 }] });
    const { open } = sortOut(all);
    expect(questionsLeft(questionList(all, [], RENEE), open)).toBe(2);
  });

  it("sorts them by who has the next move", () => {
    const { ready, waiting, open, nothing, aside, filed } = sortOut([
      ...busy,
      ...orders({ lines: [{}] }, { lines: [{ mpn: null }] }, { work: { setAside: true } }, { lines: [{}], work: { approved: true } }),
    ]);
    expect([ready, waiting, open, nothing, aside, filed].map((each) => each.length)).toEqual([1, 1, 2, 2, 1, 1]);
  });
});

/* The session works on the real store, so these use documents pasted into it. */
describe("answering", async () => {
  const { useDesk } = await import("@/lib/store");
  const session = await import("@/components/inbox/run/session");
  const { indexBook } = await import("@/lib/book");
  const { pastedDoc } = await import("@/lib/documents");
  const { BOOK } = await import("./make-orders");

  const desk = () => useDesk.getState();
  let count = 0;
  /** An order for test parts from an account with a 19% floor on them. */
  function put(text: string, decisions: Record<string, object> = {}) {
    const doc = { ...pastedDoc(text, new Date()), id: `run-${count++}` };
    desk().open(doc);
    desk().setCustomer(doc.id, "C-1");
    for (const [lineId, change] of Object.entries(decisions)) desk().decide(doc.id, lineId, change);
    return doc.id;
  }
  const list = () => questionList(
    session.useSession.getState().docIds.map((id) => openOf(id)),
    session.useSession.getState().answers,
    desk().personId === "dale" ? DALE : RENEE,
  );
  const { openOrder } = await import("@/lib/store");
  const openOf = (id: string) => openOrder(desk(), id)!;
  const take = (question: RunQuestion, id: string, reason?: string) =>
    session.answer(question, choicesFor(question, RENEE).find((choice) => choice.id === id)!, reason);

  beforeEach(() => {
    vi.useRealTimers();
    desk().resetDemo();
    desk().setBook(indexBook(BOOK));
    desk().setPerson("renee");
    session.useSession.setState({ key: "", docIds: [], answers: [], quoteIds: [], ticks: {}, spent: 0, step: 0, at: null, seen: {} });
  });

  it("records the answer on the order and moves to the next question", () => {
    const id = put("5 PLAIN1\n60 SHORT1", { L1: { price: 11 } });
    session.begin([id]);
    const [stock, price] = list();
    expect([stock.kind, price.kind]).toEqual(["stock", "price"]);

    expect(take(stock, "late")).toBe(true);
    expect(session.useSession.getState().at).toBe(price.id);
    expect(take(price, "floor")).toBe(true);
    expect(openOf(id).readiness.kind).toBe("ready");
    expect(session.useSession.getState().at).toBeNull();
    expect(list().map((q) => q.answer?.said)).toEqual(["58 ship later", "Held at $12.35"]);
  });

  it("leaves a manager's no on file when the price is held after it", () => {
    const declined = { price: 11, reason: "Match a quote", askedBy: "Renee", askedAt: "", status: "declined" as const, decidedBy: "Dale Brandt", note: "Stay at the floor." };
    const id = put("5 PLAIN1", { L1: { price: 11, exception: declined } });
    session.begin([id]);
    expect(take(list()[0], "floor")).toBe(true);
    expect(openOf(id).work.decisions.L1).toMatchObject({ price: 12.35, exception: { status: "declined", note: "Stay at the floor." } });
    expect(openOf(id).readiness.kind).toBe("ready");
  });

  it("changes an answer without leaving a trace of the first one", () => {
    const id = put("5 PLAIN1", { L1: { price: 11 } });
    session.begin([id]);
    take(list()[0], "floor");
    take(list()[0], "ask", "Large job");
    expect(openOf(id).work.decisions.L1).toMatchObject({ price: 11, exception: { status: "waiting", reason: "Large job" } });
    expect(list().map((q) => q.answer?.choiceId)).toEqual(["ask"]);
  });

  it("takes back what followed from an answer that is changed", () => {
    const id = put("60 SHORT1", { L1: { price: 5 } });
    session.begin([id]);
    take(list()[0], "late");
    take(unanswered(list())[0], "floor");
    expect(list()).toHaveLength(2);
    session.answer(list()[0], { id: "off", label: "", act: { do: "decide", change: { removed: true } }, said: "Left off" });
    expect(list().map((q) => q.answer?.said)).toEqual(["Left off"]);
    expect(openOf(id).work.decisions.L1).toEqual({ at: expect.anything(), price: 5, removed: true });
  });

  it("undoes one answer at a time, and a whole group in one go", () => {
    const [a, b] = [put("5 PLAIN1", { L1: { price: 11 } }), put("8 PLAIN1", { L1: { price: 11 } })];
    session.begin([a, b]);
    const picks = list().map((question) => ({ question, choice: choicesFor(question, RENEE)[0] }));
    const undo = session.acceptAll(picks);
    expect(unanswered(list())).toHaveLength(0);
    undo();
    expect(unanswered(list())).toHaveLength(2);
    expect(openOf(a).work.decisions.L1).toEqual({ at: expect.anything(), price: 11 });

    take(list()[0], "floor");
    take(list()[1], "usual");
    expect(session.undoLast()).toBe("Held at $13.52");
    expect(session.undoLast()).toBe("Held at $12.35");
    expect(session.undoLast()).toBeNull();
    expect(unanswered(list())).toHaveLength(2);
  });

  it("keeps the answers when someone leaves and comes back", () => {
    const [a, b] = [put("5 PLAIN1", { L1: { price: 11 } }), put("8 PLAIN1", { L1: { price: 11 } })];
    session.begin([a, b]);
    session.go(session.DECIDE);
    take(list()[0], "floor");
    session.pause();
    expect(desk().run).toBeNull();
    session.begin([a, b]);
    expect(session.useSession.getState().step).toBe(session.DECIDE);
    expect(list().map((q) => q.answer?.said ?? null)).toEqual(["Held at $12.35", null]);

    // An order that was worked on elsewhere is taken as it is.
    session.pause();
    desk().decide(a, "L1", { price: 10.5 });
    session.begin([a, b]);
    expect(unanswered(list())).toHaveLength(2);
  });

  it("files the orders together and shares out the time", () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 12, 9) });
    const [a, b, c] = [put("5 PLAIN1", { L1: { price: 11 } }), put("8 PLAIN1"), put("8 PLAIN1", { L1: { price: 11 } })];
    session.begin([a, b, c]);
    session.go(session.DECIDE);
    vi.advanceTimersByTime(20_000);
    take(list()[0], "floor");
    vi.advanceTimersByTime(10_000);
    session.go(session.APPROVE);
    const { ready, open } = sortOut([a, b, c].map(openOf));
    expect([ready.length, open.length]).toEqual([2, 1]);

    vi.advanceTimersByTime(10_000);
    expect(session.approve(ready.map((order) => order.doc.id))).toBe(2);
    const { step, spent, quoteIds, answers } = session.useSession.getState();
    expect([step, spent, quoteIds.length, answers.length]).toEqual([session.DONE, 40, 2, 0]);
    expect(desk().quotes.map((quote) => quote.approval.seconds)).toEqual([20, 20]);
  });

  it("puts an earlier order on this one, and takes it off again", () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 11, 9) });
    const before = put("5 PLAIN1\n2 PLAIN2");
    const quote = desk().approveOrder(before)!;
    vi.setSystemTime(new Date(2027, 0, 12, 9));
    const id = put("same as last time\nand 3 SHORT1");
    session.begin([id]);

    const quotes = desk().quotes;
    const [earlier, short] = list();
    expect([earlier.kind, short.kind]).toEqual(["earlier", "stock"]);
    expect(wordingOf(earlier, quotes).title).toBe("Which order do they mean?");
    const [last, ...rest] = choicesFor(earlier, RENEE, quotes);
    expect(last).toMatchObject({ label: "What we quoted on Mon, Jan 11", why: `5 PLAIN1, 2 PLAIN2. ${quote.id}.`, total: quote.totals.total });
    expect(rest.map(({ label }) => label)).toEqual(["Ask on the quote", "Ask them now"]);
    // Looking at it answers nothing yet.
    expect(session.answer(earlier, last)).toBe(false);

    const [past] = pastOrders(quotes, openOf(id));
    session.answer(earlier, sameAgain(past, [{ skuId: "TST-PLAIN1", qty: 5 }, { skuId: "TST-SHORT1", qty: 40 }]));
    const lines = () => openOf(id).order.lines.filter((line) => !line.removed).map((line) => [line.sku?.mpn, line.qty]);
    expect(lines()).toEqual([["PLAIN1", 5], ["SHORT1", 40], ["SHORT1", 3]]);
    expect(list().map((q) => q.answer?.said ?? q.kind)).toEqual(["2 lines as on Jan 11", "stock", "stock"]);

    // What was answered about one of its lines goes with it.
    take(unanswered(list())[0], "late");
    session.answer(list()[0], leaveItOff);
    expect(openOf(id).work.added).toEqual([]);
    expect(lines()).toEqual([["SHORT1", 3]]);
    expect(session.undoLast()).toBe("Left off");
    expect(lines()).toEqual([[undefined, 1], ["SHORT1", 3]]);
  });

  it("puts the repeated items on the quote, and does not list their words as left off", () => {
    vi.useFakeTimers({ now: new Date(2027, 0, 11, 9) });
    desk().approveOrder(put("5 PLAIN1"));
    vi.setSystemTime(new Date(2027, 0, 12, 9));
    const id = put("same as last time");
    session.begin([id]);
    const [past] = pastOrders(desk().quotes, openOf(id));
    session.answer(list()[0], sameAgain(past, [{ skuId: "TST-PLAIN1", qty: 10 }]));
    const quote = desk().approveOrder(id)!;
    expect(quote.lines.map(({ mpn, qty, asWritten }) => [mpn, qty, asWritten])).toEqual([["PLAIN1", 10, "same as last time"]]);
    expect(quote.notQuoted).toEqual([]);
  });

  it("asks whoever wrote when there is nothing else to quote", () => {
    const id = put("need 2 of these");
    session.begin([id]);
    const [question] = list();
    expect(question.kind).toBe("unsaid");
    expect(choicesFor(question, RENEE).map(({ id: choice }) => choice)).toEqual(["reply", "keep"]);
    take(question, "keep");
    expect(sortOut([openOf(id)]).nothing).toHaveLength(1);
  });

  it("sets a message aside, and puts it back", () => {
    const id = put("Thanks again for last week");
    session.begin([id]);
    take(list()[0], "aside");
    expect(openOf(id).work.setAside).toBe(true);
    session.undoLast();
    expect(openOf(id).work.setAside).toBe(false);
  });
});
