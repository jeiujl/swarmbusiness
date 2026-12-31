import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  acceptableGroups,
  choicesFor,
  briefOf,
  needsALook,
  placeOf,
  questionList,
  sortOut,
  takenFor,
  wordingOf,
  wordsOf,
  type RunQuestion,
} from "@/components/inbox/run/questions";
import { cannotAccept, linesOf, questionsOn, settledOn, takenBackOn, whatIf } from "@/components/order/line-view";
import { somethingToAsk, whatToAsk, writeReply } from "@/components/order/reply";
import { layOut, type Run } from "@/components/workbench/marks";
import { standingDetail, standingLabel } from "@/lib/inbox";
import type { OpenOrder } from "@/lib/store";
import type { LeftOff } from "@/lib/types";
import { makeOrder, makeRow, RENEE, type LineSpec, type OrderSpec } from "./make-orders";

/** Lines their own words took off again, on every screen that shows one. */

const by = (text: string, start: number, how: LeftOff["how"] = "taken-back"): LeftOff => ({ start, end: start + text.length, text, how });

const SCRATCH = by("scratch the PLAIN2", 100);
const BREAKERS = by("leave off the breakers", 200);
const CANCEL = by("please cancel this order", 300, "cancelled");

const PLAIN = { mpn: "PLAIN1", qty: 4 };
const one: LineSpec[] = [PLAIN, { mpn: "PLAIN2", qty: 2, leftOff: SCRATCH }];
const several: LineSpec[] = [PLAIN, { mpn: "PLAIN1", qty: 6, leftOff: BREAKERS }, { mpn: "PLAIN2", qty: 2, leftOff: BREAKERS }];
const all: LineSpec[] = [{ ...PLAIN, leftOff: CANCEL }, { mpn: "PLAIN2", qty: 2, leftOff: CANCEL }];

const order = (lines: LineSpec[], more: Partial<OrderSpec> = {}) => makeOrder("RFQ-1", { lines, ...more });
const kinds = (open: OpenOrder) => linesOf(open).map((view) => questionsOn(view).map(({ kind }) => kind));
const takenOn = (open: OpenOrder, n: number) => takenBackOn(open.order.lines[n - 1], open.order.lines);

describe("a line they took back, on the order", () => {
  it("has one question, whatever else is wrong with it", () => {
    const short = order([{ mpn: "SHORT1", qty: 60, asked: 5, band: "low", leftOff: SCRATCH }, PLAIN]);
    expect(kinds(short)).toEqual([["taken-back"], []]);
    expect(questionsOn(linesOf(short)[0])[0].issue.message).toBe("They took it back: \u201cscratch the PLAIN2\u201d.");
    expect(cannotAccept(linesOf(short)[0])).toBeNull();
  });

  it("is asked about together with the others that the same words took off", () => {
    const open = order(several);
    expect(takenOn(open, 1)).toBeNull();
    const taken = takenOn(open, 2)!;
    expect(taken).toMatchObject({ lineIds: ["L2", "L3"], at: [2, 3], title: "They took lines 2 and 3 back", words: BREAKERS.text });
    expect(takenOn(open, 3)!.lineIds).toEqual(taken.lineIds);
  });

  it("says how they did it", () => {
    const marked = (text: string, times = 1) => {
      const leftOff = by(text, 40, "marked");
      return takenOn(order([PLAIN, ...Array.from({ length: times }, () => ({ leftOff }))]), 2)!.title;
    };
    expect(["- NO", "(on hold)", "(we have one, never mind)", "[ ]", "\u2610", "( )", "~~2 PLAIN2~~", "\u2717"].map((text) => marked(text))).toEqual([
      "They marked it",
      "They wrote beside it",
      "They wrote beside it",
      "They left its box empty",
      "They left its box empty",
      "They left its box empty",
      "They crossed it out",
      "They crossed it out",
    ]);
    expect([marked("[ ]", 2), marked("~~all of it~~", 2)]).toEqual(["They left the boxes of lines 2 and 3 empty", "They crossed lines 2 and 3 out"]);
    // An empty box has no words to repeat.
    const box = order([PLAIN, { mpn: "PLAIN2", qty: 2, leftOff: by("[ ]", 40, "marked") }]);
    expect(takenOn(box, 2)!.words).toBeNull();
    expect(questionsOn(linesOf(box)[1])[0].issue.message).toBe("They left its box empty.");
    const settledAs = (removed: boolean) => settledOn(linesOf(order([PLAIN, { mpn: "PLAIN2", qty: 2, leftOff: by("[ ]", 40, "marked") }], { work: { decisions: { L2: { removed } } } }))[1])[0].text;
    expect([settledAs(true), settledAs(false)]).toEqual(["They left its box empty.", "Kept, though they left its box empty."]);
    const many = order([PLAIN, ...Array.from({ length: 6 }, () => ({ leftOff: BREAKERS }))]);
    expect(takenOn(many, 2)!.title).toBe("They took 6 lines back");
    const part = order([PLAIN, { leftOff: by("cancel the PLAIN1", 40, "cancelled") }]);
    expect(takenOn(part, 2)!.title).toBe("They cancel line 2");
    expect(takenOn(order(all), 1)!.title).toBe("They want none of it any more");
  });

  it("knows when a yes leaves nothing to quote", () => {
    expect(takenOn(order(one), 2)!.leavesNothing).toBeNull();
    expect(takenOn(order(all), 1)!.leavesNothing).toEqual(["L1", "L2"]);
    // Two sentences, a line each: only the second yes empties the order.
    const both: LineSpec[] = [{ ...PLAIN, leftOff: BREAKERS }, { mpn: "PLAIN2", leftOff: SCRATCH }];
    expect(takenOn(order(both), 1)!.leavesNothing).toBeNull();
    expect(takenOn(order(both, { work: { decisions: { L1: { removed: true } } } }), 2)!.leavesNothing).toEqual(["L2"]);
    // One of them was put back by hand, so there is something left.
    expect(takenOn(order(all, { work: { decisions: { L1: { removed: false } } } }), 2)!.leavesNothing).toBeNull();
  });

  it("keeps their words on the row once somebody agreed", () => {
    const [, line] = linesOf(order(one, { work: { decisions: { L2: { removed: true } } } }));
    expect(questionsOn(line)).toEqual([]);
    expect(settledOn(line)).toEqual([{ id: "words", text: "They took it back: \u201cscratch the PLAIN2\u201d.", undo: null }]);
    expect(cannotAccept(line)).toBe("This line is left off");
  });

  it("says so when it was kept, and asks again when that is undone", () => {
    const [, line] = linesOf(order(one, { work: { decisions: { L2: { removed: false } } } }));
    expect(questionsOn(line)).toEqual([]);
    const [kept] = settledOn(line);
    expect(kept.text).toBe("Kept, though they wrote \u201cscratch the PLAIN2\u201d.");
    expect(whatIf(line, kept.undo!)).toMatchObject({ removed: true, leftOff: SCRATCH });
  });
});

describe("lines they took back, in the inbox", () => {
  const stands = (lines: LineSpec[], work?: OrderSpec["work"]) => {
    const row = makeRow("RFQ-1", { lines, work });
    return [standingLabel(row), standingDetail(row)];
  };

  it("are something to check, unless it is all of them", () => {
    expect(stands(several)).toEqual(["2 lines to check", "Lines 2 and 3"]);
    expect(stands(all)).toEqual(["Taken back", "\u201cplease cancel this order\u201d"]);
    expect(stands(all, { decisions: { L1: { removed: false } } })).toEqual(["1 line to check", "Line 2"]);
  });
});

describe("lines they took back, in the reply", () => {
  const asks = (open: OpenOrder) => {
    const lines = linesOf(open);
    return lines.map((view) => whatToAsk(view, lines));
  };
  const brand = { name: "Pecatonica Supply Co.", phone: "815-555-0140" };
  const bodyOf = (open: OpenOrder) =>
    writeReply({ doc: open.doc, writer: "Sam", lines: linesOf(open), me: "Renee Kowalczyk", brand }).body;

  it("are asked about once", () => {
    expect(asks(order(one))).toEqual([null, "“2 PLAIN2”: you also wrote “scratch the PLAIN2”. Do you still want it?"]);
    expect(asks(order(several))).toEqual([
      null,
      "“6 PLAIN1” and “2 PLAIN2”: you also wrote “leave off the breakers”. Do you still want them?",
      null,
    ]);
    expect(asks(order(all))).toEqual(["You wrote “please cancel this order”. Do you still want any of it?", null]);
    expect(asks(order([PLAIN, { mpn: "PLAIN2", qty: 2, leftOff: by("[ ]", 40, "marked") }]))[1]).toBe("“2 PLAIN2”: you left its box empty. Do you still want it?");
    expect(asks(order([PLAIN, { mpn: "PLAIN2", qty: 2, leftOff: by("~~2 PLAIN2~~", 40, "marked") }]))[1]).toBe("“2 PLAIN2”: you crossed it out. Do you still want it?");
    expect(somethingToAsk(linesOf(order(one)))).toBe(true);
    expect(somethingToAsk(linesOf(order(one, { work: { decisions: { L2: { removed: true } } } })))).toBe(false);
  });

  it("do not keep us from pricing the rest", () => {
    const body = bodyOf(order(one));
    expect(body).toContain("One question:");
    expect(body).toContain("The other line is clear.");
    expect(bodyOf(order([...one, { mpn: null, text: "2 whatsits" }]))).toContain("2 questions before I can price all of it:");
  });
});

describe("lines they took back, in the document", () => {
  const text = "4 PLAIN1\n2 PLAIN2\n\nactually scratch the PLAIN2, thanks";
  const at = text.indexOf("scratch");
  const taken = by("scratch the PLAIN2", at);
  const open = makeOrder("RFQ-1", { text, lines: [{ mpn: "PLAIN1", qty: 4 }, { mpn: "PLAIN2", qty: 2, leftOff: taken }] });
  const runs = layOut(text, open.result).flatMap((block) => block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.runs)));
  const wordsIn = (run: Run) => run.pieces.map((piece) => piece.text).join("");

  it("have the words that took them off marked as theirs, and not as the line itself", () => {
    const mine = runs.filter((run) => run.lineId === "L2");
    expect(mine.map((run) => [wordsIn(run), run.first, run.beside])).toEqual([
      ["2 PLAIN2", true, false],
      ["scratch the PLAIN2", false, true],
    ]);
  });

  it("keep the line itself the first of its words, also where the sentence stands above the list", () => {
    const above = "skip the PLAIN2 below\n\n4 PLAIN1\n2 PLAIN2";
    const words = by("skip the PLAIN2 below", 0);
    const { result } = makeOrder("RFQ-1", { text: above, lines: [{ mpn: "PLAIN1", qty: 4 }, { mpn: "PLAIN2", qty: 2, leftOff: words }] });
    const mine = layOut(above, result)
      .flatMap((block) => block.rows.flatMap((row) => row.cells.flatMap((cell) => cell.runs)))
      .filter((run) => run.lineId === "L2");
    expect(mine.map((run) => [wordsIn(run), run.first, run.beside])).toEqual([
      ["skip the PLAIN2 below", false, true],
      ["2 PLAIN2", true, false],
    ]);
  });
});

describe("lines they took back, in the morning run", () => {
  const list = (lines: LineSpec[], work?: OrderSpec["work"]) => questionList([order(lines, { work })], [], RENEE);
  const labels = (question: RunQuestion) => choicesFor(question, RENEE).map(({ label }) => label);

  it("are one question, before all others", () => {
    const [question, ...rest] = list([{ asked: 11, qty: 5 }, ...several]);
    expect(rest.map(({ kind }) => kind)).toEqual(["price"]);
    expect(question.kind).toBe("taken-back");
    expect(wordingOf(question)).toEqual({ title: "They took lines 3 and 4 back", detail: "6 PLAIN1 and 2 PLAIN2" });
    expect([wordsOf(question), placeOf(question), briefOf(question)]).toEqual([
      "leave off the breakers",
      "lines 3 and 4",
      "They took lines 3 and 4 back",
    ]);
    expect(labels(question)).toEqual(["Leave both off", "Keep both", "Ask Sam first"]);
    expect(takenFor(question, choicesFor(question, RENEE)[0])).toEqual({ item: null, qty: null, doubt: "They took lines 3 and 4 back." });
    expect(needsALook(question)).toBeNull();
  });

  it("name the line and their words when it is one", () => {
    const [question] = list(one);
    expect(wordingOf(question)).toEqual({ title: "They took it back", words: "scratch the PLAIN2", detail: null });
    expect([wordsOf(question), placeOf(question), briefOf(question)]).toEqual([
      "2 PLAIN2",
      "line 2",
      "They took it back: \u201cscratch the PLAIN2\u201d",
    ]);
    expect(labels(question)).toEqual(["Leave it off", "Keep it", "Ask Sam first"]);
  });

  it("name only the first few of a long list", () => {
    const [question] = list([PLAIN, ...Array.from({ length: 9 }, (_, i) => ({ mpn: "PLAIN1", qty: i + 1, leftOff: BREAKERS }))]);
    expect(wordingOf(question)).toEqual({
      title: "They took 9 lines back",
      detail: "1 PLAIN1, 2 PLAIN1, 3 PLAIN1, 4 PLAIN1, 5 PLAIN1 and 4 more",
    });
    expect(placeOf(question)).toBe("9 lines");
  });

  it("put the whole message up for setting aside when nothing would be left, and leave that to be looked at", () => {
    const [question, ...rest] = list(all);
    expect(rest).toEqual([]);
    expect(wordingOf(question).title).toBe("They want none of it any more");
    expect(labels(question)[0]).toBe("Set the message aside");
    expect(needsALook(question)).toBe("It is the whole message");
    expect(acceptableGroups([question], RENEE)).toEqual([]);
  });

  it("are open until somebody has said, and then there is nothing to quote", () => {
    expect(sortOut([order(all)])).toMatchObject({ open: [{}], nothing: [] });
    expect(sortOut([order(all, { work: { decisions: { L1: { removed: true }, L2: { removed: true } } } })])).toMatchObject({ open: [], nothing: [{}] });
  });
});

/* These work on the real store, with a message pasted into it. */
describe("answering about lines they took back", async () => {
  const { openOrder, useDesk } = await import("@/lib/store");
  const session = await import("@/components/inbox/run/session");
  const actions = await import("@/components/order/actions");
  const { indexBook } = await import("@/lib/book");
  const { pastedDoc } = await import("@/lib/documents");
  const { BOOK } = await import("./make-orders");

  const desk = () => useDesk.getState();
  const openOf = (id: string) => openOrder(desk(), id)!;
  const viewOf = (id: string, n: number) => linesOf(openOf(id))[n - 1];
  const off = (id: string) => openOf(id).order.lines.map(({ removed }) => removed);
  const undecided = (id: string) => openOf(id).order.lines.map(({ leftOff }) => leftOff !== null);

  // There is no page to scroll in here.
  beforeAll(() => {
    vi.stubGlobal("document", { querySelector: () => null, querySelectorAll: () => [], activeElement: null });
    vi.stubGlobal("CSS", { escape: String });
    vi.stubGlobal("requestAnimationFrame", () => 0);
  });
  afterAll(() => vi.unstubAllGlobals());

  let count = 0;
  function put(text: string) {
    const doc = { ...pastedDoc(text, new Date()), id: `struck-${count++}` };
    desk().open(doc);
    desk().setCustomer(doc.id, "C-1");
    return doc.id;
  }
  const list = () => {
    const { docIds, answers } = session.useSession.getState();
    return questionList(docIds.map(openOf), answers, RENEE);
  };
  const take = (question: RunQuestion, id: string) =>
    session.answer(question, choicesFor(question, RENEE).find((choice) => choice.id === id)!);

  beforeEach(() => {
    desk().resetDemo();
    desk().setBook(indexBook(BOOK));
    desk().setPerson("renee");
    session.useSession.setState({ key: "", docIds: [], answers: [], quoteIds: [], ticks: {}, spent: 0, step: 0, at: null, seen: {} });
  });

  const PART = "4 PLAIN1\n2 PLAIN2\n\nactually scratch the PLAIN2";
  const WHOLE = "4 PLAIN1\n2 PLAIN2\n\nplease cancel this order";

  it("reads both messages the way these tests take them", () => {
    expect(undecided(put(PART))).toEqual([false, true]);
    expect(undecided(put(WHOLE))).toEqual([true, true]);
  });

  it("agrees with one key on the order, and brings the question back", () => {
    const id = put(PART);
    actions.acceptLine(viewOf(id, 2));
    expect([off(id), undecided(id), openOf(id).readiness.kind]).toEqual([[false, true], [false, false], "ready"]);
    actions.resetLine(viewOf(id, 2));
    expect(undecided(id)).toEqual([false, true]);
  });

  it("keeps it on the quote against their words", () => {
    const id = put(PART);
    actions.keepTakenBack(viewOf(id, 2));
    expect([off(id), openOf(id).readiness.kind]).toEqual([[false, false], "ready"]);
    // Off again by hand, and back once more, without the question.
    actions.leaveOff(viewOf(id, 2));
    actions.putBack(viewOf(id, 2));
    expect([off(id), undecided(id)]).toEqual([[false, false], [false, false]]);
  });

  it("leaves off one line of several without answering for the others", () => {
    const id = put(WHOLE);
    actions.leaveOff(viewOf(id, 1));
    expect(undecided(id)).toEqual([false, true]);
  });

  it("takes a message with nothing left in it out of the queue, lines and all", () => {
    const id = put(WHOLE);
    actions.acceptLine(viewOf(id, 1));
    expect([off(id), undecided(id), openOf(id).work.setAside]).toEqual([[true, true], [false, false], true]);
  });

  it("answers for every line at once in the run, and takes that back at once", () => {
    const id = put("4 PLAIN1\n2 PLAIN2\n6 SHORT1\n\nleave off the PLAIN2 and the SHORT1");
    session.begin([id]);
    expect(undecided(id)).toEqual([false, true, true]);
    expect(list().map(({ kind }) => kind)).toEqual(["taken-back"]);

    take(list()[0], "off");
    expect([off(id), openOf(id).readiness.kind]).toEqual([[false, true, true], "ready"]);
    // The question stays in the list as it was asked, with what was said.
    const [given] = list();
    expect([wordingOf(given).title, given.answer?.said]).toEqual(["They took lines 2 and 3 back", "Left off"]);

    // Another answer goes for the same lines.
    take(given, "back");
    expect(off(id)).toEqual([false, false, false]);
    // Six of a part we have two of is a question again.
    expect(list().map(({ kind, answer }) => [kind, answer?.said ?? null])).toEqual([["taken-back", "Kept"], ["stock", null]]);

    expect(session.undoLast()).toBe("Kept");
    expect(undecided(id)).toEqual([false, true, true]);
    expect(openOf(id).work.decisions).toEqual({});
  });

  it("sets the message aside in the run, and brings it back with its question", () => {
    const id = put(WHOLE);
    session.begin([id]);
    take(list()[0], "aside");
    expect([openOf(id).work.setAside, off(id), undecided(id)]).toEqual([true, [true, true], [false, false]]);
    expect(list().map(({ answer }) => answer?.said)).toEqual(["Set aside"]);
    expect(wordingOf(list()[0]).title).toBe("They want none of it any more");

    session.undoLast();
    expect([openOf(id).work.setAside, undecided(id)]).toEqual([false, [true, true]]);
    expect(list().map(({ kind, answer }) => [kind, answer])).toEqual([["taken-back", null]]);
  });
});
