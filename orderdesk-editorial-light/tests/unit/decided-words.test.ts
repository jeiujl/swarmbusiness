import { beforeEach, describe, expect, it, vi } from "vitest";
import { choicesFor, needsALook, questionList, type RunQuestion } from "@/components/inbox/run/questions";
import * as session from "@/components/inbox/run/session";
import { CATALOG } from "@/data/catalog";
import { CUSTOMERS } from "@/data/customers";
import { DEFAULT_MARGIN_RULES } from "@/data/margin-rules";
import { RFQS } from "@/data/rfqs";
import { DEMO_BOOK, indexBook, type BookIndex } from "@/lib/book";
import { dated, kept, place, readAs, type Reading } from "@/lib/decisions";
import { pastedDoc, rfqToDoc } from "@/lib/documents";
import { runEngine } from "@/lib/engine";
import { impactOfCosts, snapshotOf } from "@/lib/impact";
import { nextStepLabel } from "@/lib/labels";
import type { Decisions } from "@/lib/order";
import { allQuotes, openOrder, personOf, undoable, useDesk } from "@/lib/store";
import type { LineDecision, OrderLine, Sku } from "@/lib/types";

/** A decision belongs to the words of the customer. Another catalog can count the lines differently. */

const uom = (skuId: string | null) => (skuId ? "EA" : undefined);
const line = (id: string, start: number, end: number, skuId: string | null, qty = 1) =>
  ({ id, qty, source: { start, end, text: "", parts: [] }, match: skuId ? { skuId, confidence: 100, method: "part-number", evidence: [] } : null }) as unknown as OrderLine;
const reading = (lines: OrderLine[], has: (id: string) => boolean = () => true, customerId: string | null = null): Reading => ({
  lines,
  book: { sku: (id) => (id && has(id) ? ({ id, mpn: id, uom: "EA" } as Sku) : null) },
  customerId,
});

const A = line("L1", 0, 10, "A", 12);
const B = line("L2", 11, 20, "B", 4);
const both = reading([A, B]);
/** Decided on both lines as they stand here. */
const stored = (decisions: Decisions, was = both) => kept({ decisions, behind: [] }, was);

describe("a decision and its words", () => {
  it("remembers where the line stood, which item it was and how many", () => {
    expect(stored({ L1: { price: 5 } })).toEqual({ L1: { price: 5, at: { start: 0, end: 10, skuId: "A", qty: 12, uom: uom("A"), customerId: null } } });
  });

  it("finds its line again whatever number that has now", () => {
    const now = reading([line("L1", 0, 5, "N"), { ...A, id: "L2", source: { ...A.source, start: 6, end: 10 } }, { ...B, id: "L3" }]);
    const { decisions, again } = place(stored({ L2: { price: 7 } }), now);
    expect(decisions).toMatchObject({ L3: { price: 7 } });
    expect(Object.keys(decisions)).toEqual(["L3"]);
    expect(again.size).toBe(0);
  });

  it("is left behind when its line is gone, and there again when the line is", () => {
    const decided = stored({ L1: { qty: 3 }, L2: { price: 7 } });
    const gone = place(decided, reading([{ ...B, id: "L1" }]));
    expect(gone.decisions).toEqual({ L1: decided.L2 });
    expect(gone.behind).toEqual([decided.L1]);
    expect(gone.again.size).toBe(0);
    // Somebody goes on working meanwhile, and then the old price file is back.
    const later = kept({ decisions: { L1: { ...decided.L2, approved: true } }, behind: gone.behind }, reading([{ ...B, id: "L1" }]));
    expect(place(later, both).decisions).toMatchObject({ L1: { qty: 3 }, L2: { price: 7, approved: true } });
  });

  it.each<[string, OrderLine, ((id: string) => boolean)?]>([
    ["another item", line("L1", 0, 10, "C", 12)],
    ["no item", line("L1", 0, 10, null, 12)],
    ["another count", line("L1", 0, 10, "A", 1)],
    ["words cut shorter", line("L1", 0, 6, "A", 12)],
    ["words cut longer", line("L1", 0, 20, "A", 12)],
  ])("keeps nothing for %s, and asks to look again", (_, now) => {
    const { decisions, again } = place(stored({ L1: { price: 5, approved: true } }), reading([now]));
    expect(decisions).toEqual({});
    expect([...again.keys()]).toEqual(["L1"]);
  });

  it("keeps nothing where the item somebody picked has left the catalog", () => {
    const decided = stored({ L1: { skuId: "X", price: 5 } });
    expect(place(decided, reading([A, B], (id) => id !== "X"))).toMatchObject({ decisions: {}, again: new Map([["L1", expect.anything()]]) });
    expect(place(decided, both).decisions).toHaveProperty("L1.price", 5);
  });

  it("asks about every part when one line was cut in two", () => {
    const { again } = place(stored({ L1: { price: 5 } }), reading([line("L1", 0, 4, "C"), line("L2", 5, 10, "A", 12), { ...B, id: "L3" }]));
    expect([...again.keys()]).toEqual(["L1", "L2"]);
  });

  it("asks nothing where a decision had been taken back", () => {
    expect(place(stored({ L1: { price: undefined } }), reading([line("L1", 0, 10, "C")])).again.size).toBe(0);
  });

  it("stops asking once somebody has decided on the line as it is now", () => {
    const now = reading([line("L1", 0, 10, "C", 12), B]);
    const first = place(stored({ L1: { price: 5 } }), now);
    const then = kept({ decisions: { L1: { approved: true } }, behind: first.behind }, now);
    expect(place(then, now)).toMatchObject({ decisions: { L1: { approved: true } }, again: new Map() });
    expect(place(then, now).decisions.L1).not.toHaveProperty("price");
  });
});

describe("decisions from before their words were kept", () => {
  const old: Decisions = { L2: { price: 7 } };

  it("go by the reading they were made with", () => {
    const now = reading([line("L1", 0, 5, "N"), { ...B, id: "L2", source: { ...A.source, start: 6, end: 10 } }, { ...B, id: "L3" }]);
    expect(place(dated(old, { readThen: () => both, length: 20, hasQuote: false }), now).decisions).toEqual({ L3: { price: 7, at: readAs(B, old.L2, both) } });
  });

  it("make the whole order one to look at when nobody has that reading any more", () => {
    const { decisions, again } = place(dated(old, { readThen: () => null, length: 20, hasQuote: false }), both);
    expect(decisions).toEqual({});
    expect([...again.keys()]).toEqual(["L1", "L2"]);
  });
});

/* ------------------------------------------------------------------ */
/* On the desk                                                         */
/* ------------------------------------------------------------------ */

const desk = () => useDesk.getState();
const NEW_ITEM: Sku = {
  ...DEMO_BOOK.sku("SQD-QO120")!,
  ...{ id: "ZOR-ZORBLATT", mpn: "ZORBLATT", brand: "Zorb", description: "ZORBLATT MOUNTING KIT", cost: 210, list: 420, aliases: [], subs: [], replaces: [] },
};
let made = 0;
const bookOf = (skus: Sku[]): BookIndex => indexBook({ version: `prices-${++made}`, skus, customers: CUSTOMERS, ours: DEMO_BOOK.ours });
const withNewItem = () => bookOf([...CATALOG, NEW_ITEM]);

const TEXT = "Mike here, need for Friday:\n\nZORBLATT\n2 rolls 12 thhn blk stranded\n4 ek163s driers\n12 QO120\n\nThx, Mike";
const order = (id: string) => openOrder(desk(), id)!;
const lineOn = (id: string, words: string) => order(id).order.lines.find(({ source }) => source.text.includes(words))!;
/** What stands on the order for these words, whatever number they have. */
const stands = (id: string, words: string) => {
  const { sku, qty, unitPrice, removed, approved } = lineOn(id, words);
  return { item: sku?.mpn, qty, unitPrice, removed, approved };
};

let pasted = 0;
function put(text = TEXT): string {
  const doc = { ...pastedDoc(text, new Date()), id: `words-${pasted++}` };
  desk().open(doc);
  desk().skip();
  return doc.id;
}
const decide = (id: string, words: string, change: LineDecision) => desk().decide(id, lineOn(id, words).id, change);

beforeEach(() => {
  vi.useRealTimers();
  desk().resetDemo();
  desk().setPerson("renee");
});

describe("an order while the catalog changes", () => {
  it("keeps every decision on its line when a price file turns a row into one", () => {
    const id = put();
    decide(id, "QO120", { qty: 24 });
    decide(id, "ek163s", { price: 60 });
    decide(id, "thhn", { removed: true });
    const before = ["12 QO120", "ek163s", "thhn"].map((words) => stands(id, words));
    desk().setBook(withNewItem());
    expect(lineOn(id, "ZORBLATT").sku?.mpn).toBe("ZORBLATT");
    expect(["12 QO120", "ek163s", "thhn"].map((words) => stands(id, words))).toEqual(before);
    // And when it is taken back.
    desk().setBook(null);
    expect(["12 QO120", "ek163s", "thhn"].map((words) => stands(id, words))).toEqual(before);
  });

  it("keeps a manager's answer on the line it was given for", () => {
    const id = put();
    desk().askException(id, lineOn(id, "12 QO120").id, { price: 6.2, reason: "Large job, more to follow" });
    desk().setBook(withNewItem());
    const open = order(id);
    const waiting = open.order.lines.filter(({ issues }) => issues.some(({ code }) => code === "awaiting-approval"));
    expect(waiting.map(({ sku }) => sku?.mpn)).toEqual(["QO120"]);
    expect(open.work.decisions[lineOn(id, "ZORBLATT").id]?.exception).toBeUndefined();
  });

  it("asks to look again where the words mean another item now, and files nothing until somebody has", () => {
    const id = put("4 ek163s driers\n12 QO120");
    decide(id, "QO120", { price: 9 });
    const { skuId } = lineOn(id, "QO120").sku ? { skuId: lineOn(id, "QO120").sku!.id } : { skuId: "" };
    // The item leaves the catalog, and another one goes by that number.
    desk().setBook(bookOf([...CATALOG.filter((sku) => sku.id !== skuId), { ...DEMO_BOOK.sku(skuId)!, id: "GE-QO120", brand: "GE", cost: 31, list: 62 }]));
    const open = order(id);
    const at = lineOn(id, "QO120");
    expect(at.sku?.id).toBe("GE-QO120");
    expect(at.unitPrice).not.toBe(9);
    expect(open.readiness).toEqual({ kind: "look", lineIds: [at.id] });
    expect(open.again).toBe("The catalog changed since you decided on line 2. Look at it again.");
    expect(at.issues.find(({ code }) => code === "look-again")?.message).toMatch(/^When this was decided on, it read as 12 of /);
    expect(nextStepLabel(open.readiness, open.order)).toBe("Check line 2");
    expect(desk().approveOrder(id)).toBeNull();
    // Any choice about the line as it is now settles it.
    desk().decide(id, at.id, { approved: true });
    expect(order(id).again).toBeUndefined();
    expect(order(id).readiness.kind).not.toBe("look");
  });

  it("says so of a line that has lost its item as well", () => {
    const id = put("4 ek163s driers\n12 QO120");
    decide(id, "QO120", { qty: 24 });
    desk().setBook(bookOf(CATALOG.filter((sku) => sku.id !== "SQD-QO120")));
    const at = lineOn(id, "QO120");
    if (!at.sku) expect(order(id).readiness).toEqual({ kind: "look", lineIds: [at.id] });
    else expect(order(id).again).toContain("line 2");
  });

  it("says that the account changed when that is what it was", () => {
    // What an account bought before settles which of several items plain words mean.
    const id = put("12 QO120");
    decide(id, "QO120", { price: 9 });
    const placed = place(
      { L1: { price: 9, at: { start: 0, end: 8, skuId: "OTHER", qty: 12, customerId: "C-9" } } },
      { lines: order(id).result.lines, book: DEMO_BOOK, customerId: null },
    );
    expect(placed.again.get("L1")).toMatchObject({ because: "account" });
  });

  it("starts a revision from the lines as they were filed", () => {
    const id = put();
    decide(id, "12 QO120", { qty: 24 });
    const filed = desk().approveOrder(id)!;
    const asFiled = JSON.stringify(filed);
    desk().setBook(withNewItem());
    expect(JSON.stringify(allQuotes(desk()).find((quote) => quote.id === filed.id))).toBe(asFiled);
    desk().revise(id);
    const open = order(id);
    for (const { asWritten, mpn, qty, unitPrice } of filed.lines) {
      expect(stands(id, asWritten)).toMatchObject({ item: mpn, qty, unitPrice, approved: true });
    }
    // The new line was not on the quote, so it does not slip onto the next one.
    const fresh = lineOn(id, "ZORBLATT");
    expect(open.readiness).toEqual({ kind: "look", lineIds: [fresh.id] });
    desk().decide(id, fresh.id, { removed: true });
    const again = desk().approveOrder(id)!;
    expect(again.lines.map(({ mpn, qty }) => [mpn, qty])).toEqual(filed.lines.map(({ mpn, qty }) => [mpn, qty]));
  });

  it("asks nothing after starting over on a filed order", () => {
    const id = put();
    desk().approveOrder(id);
    desk().revise(id);
    desk().restart(id);
    decide(id, "12 QO120", { qty: 24 });
    expect(order(id).again).toBeUndefined();
  });

  it("does not ask again about a line that was put back to how it was read", () => {
    const id = put();
    decide(id, "12 QO120", { qty: 24 });
    desk().approveOrder(id);
    desk().revise(id);
    desk().resetLine(id, lineOn(id, "12 QO120").id);
    expect(stands(id, "12 QO120")).toMatchObject({ qty: 12, approved: false });
    expect(order(id).again).toBeUndefined();
  });

  it("undoes on the words as well", () => {
    const id = put();
    decide(id, "12 QO120", { qty: 24 });
    const undo = undoable([id], () => decide(id, "ek163s", { price: 60 }));
    desk().setBook(withNewItem());
    undo();
    expect(stands(id, "12 QO120").qty).toBe(24);
    expect(order(id).work.decisions[lineOn(id, "ek163s").id]).toBeUndefined();
  });

  it("says of the right lines what the price file did to them", () => {
    const id = put();
    const before = snapshotOf([order(id)]);
    desk().setBook(withNewItem());
    const { found, orders, cost } = impactOfCosts(before, [order(id)]);
    expect(found.map(({ line }) => line.sku!.mpn)).toEqual(["ZORBLATT"]);
    expect({ orders, cost }).toEqual({ orders: 0, cost: 0 });
  });

  it("asks about words that somebody had added by hand and that are read now", () => {
    const id = put();
    const start = TEXT.indexOf("ZORBLATT");
    const before = order(id).order.lines.length;
    if (lineOn(id, "ZORBLATT")) return;
    desk().addLine(id, { skuId: "SQD-QO120", qty: 1, span: { start, end: start + 9 } });
    desk().setBook(withNewItem());
    const open = order(id);
    expect(open.order.lines).toHaveLength(before + 2);
    const read = open.order.lines.find(({ id: lineId, source }) => lineId.startsWith("L") && source.text.includes("ZORBLATT"))!;
    expect(open.readiness).toEqual({ kind: "look", lineIds: [read.id] });
  });

  it("keeps a decision on a line that was added by hand", () => {
    const id = put();
    const added = desk().addLine(id, { skuId: "SQD-QO230", qty: 3 })!;
    desk().decide(id, added, { price: 70 });
    desk().setBook(withNewItem());
    expect(order(id).order.lines.find((one) => one.id === added)).toMatchObject({ qty: 3, unitPrice: 70 });
  });

  it("goes by the number only while nobody knows better", () => {
    const id = put();
    const at = lineOn(id, "12 QO120").id;
    // As an older version saved it.
    const old = { ...desk().work[id], decisions: { [at]: { qty: 24 } } };
    useDesk.setState({ work: { [id]: old } });
    expect(stands(id, "12 QO120").qty).toBe(24);
    desk().setBook(withNewItem());
    expect(stands(id, "12 QO120").qty).toBe(24);
    expect(order(id).again).toBeUndefined();
    // Made with a price file that is gone.
    useDesk.setState({ work: { [id]: { ...old, bookVersion: "long gone" } } });
    expect(order(id).readiness).toMatchObject({ kind: "look", lineIds: order(id).result.lines.map((one) => one.id) });
    expect(order(id).again).toMatch(/^The catalog changed since you worked on this order\. Look at lines 1, 2/);
  });
});

describe("a morning run while the catalog changes", () => {
  const list = () => questionList([order(session.useSession.getState().docIds[0])], session.useSession.getState().answers, personOf(desk()));
  const about = (words: string) => list().find(({ view }) => view?.read.source.text.includes(words))!;
  const said = (question: RunQuestion, id: string) => choicesFor(question, personOf(desk())).find((choice) => choice.id === id)!;

  it("keeps each answer with its question, and takes it back there", () => {
    const id = put();
    decide(id, "ek163s", { price: 60 });
    decide(id, "12 QO120", { price: 1 });
    session.begin([id]);
    expect(session.answer(about("12 QO120"), said(about("12 QO120"), "floor"))).toBe(true);
    expect(stands(id, "12 QO120").unitPrice).toBeGreaterThan(1);

    desk().setBook(withNewItem());
    expect(about("12 QO120")).toMatchObject({ answer: { choiceId: "floor" }, view: { line: { sku: { mpn: "QO120" } } } });
    expect(session.undoLast()).toMatch(/^Held at/);
    expect([stands(id, "12 QO120").unitPrice, stands(id, "ek163s").unitPrice]).toEqual([1, 60]);
    expect(about("12 QO120").answer).toBeNull();
  });

  it("asks by itself about a line that means something else now", () => {
    const id = put("4 ek163s driers\n12 QO120");
    decide(id, "QO120", { price: 9 });
    const { sku } = lineOn(id, "QO120");
    desk().setBook(bookOf([...CATALOG.filter((one) => one.id !== sku!.id), { ...sku!, id: "GE-QO120", brand: "GE", cost: 31, list: 62 }]));
    session.begin([id]);
    expect(about("QO120")).toMatchObject({ kind: "match", issue: { code: "look-again" }, view: { line: { sku: { id: "GE-QO120" } } } });
    expect(needsALook(about("QO120"))).not.toBeNull();
  });
});

/* ------------------------------------------------------------------ */
/* At random                                                           */
/* ------------------------------------------------------------------ */

/** The same numbers every time, so a failure can be looked at. */
function dice(seed: number) {
  let state = seed;
  const roll = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
  return { roll, below: (n: number) => Math.floor(roll() * n), pick: <T>(from: T[]) => from[Math.floor(roll() * from.length)] };
}

/** Each with a price nobody else has, so the test can tell whose it was. */
const CHOICES = (price: number): LineDecision[] => [
  { price },
  { price, qty: price * 2 },
  { price, removed: true },
  { price, approved: true },
  { price, acceptShort: true },
  { price, exception: { price, reason: "Old stock", askedBy: "Renee", askedAt: "2027-01-12T10:00:00.000Z", status: "waiting" } },
];

describe("200 orders, at random", () => {
  it("never puts a decision on other words than its own", { timeout: 120_000 }, () => {
    const { below, pick, roll } = dice(7);
    const read = (text: string, book: BookIndex) =>
      ({ lines: runEngine({ text, from: null, subject: "", receivedAt: "2027-01-12T10:00:00.000Z", rules: DEFAULT_MARGIN_RULES }, book).lines, book, customerId: null }) satisfies Reading;
    let decided = 0;
    let moved = 0;
    let asked = 0;
    // Twenty catalogs, because reading one is what takes the time.
    for (let shop = 0; shop < 10; shop++) {
      const orders = Array.from({ length: 20 }, (_, i) => {
        const text = rfqToDoc(RFQS[(shop * 20 + i) % RFQS.length], new Date()).text.split("\n").filter(() => roll() > 0.1).join("\n");
        const first = read(text, DEMO_BOOK);
        const decisions: Decisions = {};
        for (const { id } of first.lines) if (roll() < 0.6) decisions[id] = pick(CHOICES(1000 + decided++));
        return { text, first, decisions, record: kept({ decisions, behind: [] }, first) };
      });
      for (let round = 0; round < 2; round++) {
        // Items they wrote leave the catalog, and words of theirs become items.
        const used = new Set(orders.flatMap(({ first }) => first.lines.flatMap(({ match }) => match?.skuId ?? [])));
        const gone = new Set([...used].filter(() => roll() < 0.3));
        const fresh = orders.flatMap(({ text }, i) =>
          Array.from({ length: 1 + below(2) }, (_, j): Sku => {
            const mpn = (pick(text.match(/[a-z0-9][a-z0-9/.-]{3,}/gi) ?? []) ?? `X${i}`).toUpperCase();
            return { ...NEW_ITEM, id: `NEW-${shop}-${round}-${i}-${j}-${mpn}`, mpn };
          }),
        );
        const book = bookOf([...CATALOG.filter(({ id }) => !gone.has(id)), ...fresh]);
        for (const order of orders) {
          const { first, decisions } = order;
          const now = read(order.text, book);
          const placed = place(order.record, now);
          for (const [id, decision] of Object.entries(placed.decisions)) {
            const at = now.lines.find((one) => one.id === id)!;
            const theirs = first.lines.find((one) => decisions[one.id]?.price === decision.price)!;
            expect([at.source.start, at.source.end, at.match?.skuId, at.qty]).toEqual([theirs.source.start, theirs.source.end, theirs.match?.skuId, theirs.qty]);
            if (theirs.id !== id) moved += 1;
          }
          // Every other decision is on nothing, and asks where its words are a line.
          for (const { id, source } of first.lines) {
            if (!decisions[id] || Object.values(placed.decisions).some(({ at }) => at!.start === source.start && at!.end === source.end)) continue;
            const over = now.lines.filter((one) => one.source.start < source.end && one.source.end > source.start && !placed.decisions[one.id]);
            for (const one of over) expect(placed.again.has(one.id)).toBe(true);
            asked += over.length;
          }
          order.record = kept(placed, now);
        }
      }
      // With the first catalog again, everything is where it was.
      for (const { record, first, decisions } of orders) {
        expect(place(record, first).decisions).toEqual(kept({ decisions, behind: [] }, first));
      }
    }
    expect(decided).toBeGreaterThan(500);
    expect(moved).toBeGreaterThan(50);
    expect(asked).toBeGreaterThan(50);
  });
});
