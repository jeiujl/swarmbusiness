import { beforeEach, describe, expect, it } from "vitest";
import { unreadRow } from "@/lib/attached";
import { indexBook } from "@/lib/book";
import type { OpenOrder } from "@/lib/desk";
import { pastedDoc } from "@/lib/documents";
import { isOpen } from "@/lib/inbox";
import { docOf, openOrder, undoable, useDesk } from "@/lib/store";
import type { Customer, Sku } from "@/lib/types";

/**
 * Putting the text of a request right: typing in what a file says that nobody
 * could read, or correcting a word. It stays the same order, and what was
 * decided stays with the words it was decided about.
 */

const item = (mpn: string, more: Partial<Sku> = {}): Sku => ({
  id: `TST-${mpn}`,
  mpn,
  brand: "Test",
  description: `BREAKER ${mpn}`,
  kind: "breaker",
  category: "breakers",
  attrs: {},
  uom: "EA",
  cost: 10,
  list: 30,
  stock: { RFD: 100, MSN: 0, DBQ: 0 },
  leadDays: 4,
  aliases: [],
  subs: [],
  replaces: [],
  ...more,
});

const account: Customer = {
  id: "C-1",
  name: "Test Mechanical",
  trade: "HVAC contractor",
  tier: "contract",
  contacts: [],
  domains: ["test.example"],
  branch: "RFD",
  terms: "Net 30",
  taxExempt: true,
  address: [],
  lastPaid: {},
  flags: [],
};

const BOOK = indexBook({ version: "corrected", customers: [account], skus: ["FIRST1", "SECOND2", "THIRD3", "FOURTH4"].map((mpn) => item(mpn)) });

const desk = () => useDesk.getState();
const order = (id: string): OpenOrder => openOrder(desk(), id)!;
const sold = (id: string) => order(id).order.lines.map(({ sku, qty, unitPrice }) => [qty, sku?.mpn ?? null, unitPrice]);
const again = (id: string) => order(id).order.lines.flatMap(({ issues }, i) => (issues.some(({ code }) => code === "look-again") ? [i + 1] : []));

let next = 0;
function put(text: string): string {
  const doc = { ...pastedDoc(text, new Date()), id: `text-${next++}` };
  desk().open(doc);
  desk().setCustomer(doc.id, "C-1");
  desk().skip();
  return doc.id;
}

const SHEET = unreadRow("po 4471.xls", "the old Excel format");
const TYPED = "[Attached: po 4471.xls]";

beforeEach(() => {
  desk().resetDemo();
  desk().setBook(BOOK);
  desk().setPerson("renee");
});

describe("typing in what a file says", () => {
  const TEXT = `4 FIRST1\n2 SECOND2\n${SHEET}`;

  it("puts its lines on this order, and leaves what was decided as it is", () => {
    const id = put(TEXT);
    desk().decide(id, "L1", { price: 14 });
    desk().decide(id, "L2", { qty: 5 });
    expect(desk().correctText(id, `4 FIRST1\n2 SECOND2\n${TYPED}\n3 THIRD3\n6 FOURTH4`)).toBeNull();
    expect(sold(id)).toEqual([
      [4, "FIRST1", 14],
      [5, "SECOND2", 13.52],
      [3, "THIRD3", 13.52],
      [6, "FOURTH4", 13.52],
    ]);
    expect(again(id)).toEqual([]);
    expect(order(id).again).toBeUndefined();
  });

  it("is one request before and after, and what came in stays on file as it came", () => {
    const id = put(TEXT);
    const waiting = () => desk().docs.filter((doc) => isOpen(desk(), doc.id));
    desk().correctText(id, `4 FIRST1\n2 SECOND2\n${TYPED}\n3 THIRD3`);
    expect(waiting()).toHaveLength(1);
    expect(desk().docId).toBe(id);
    expect(docOf(desk(), id)!.text).toBe(TEXT);
    expect(order(id).doc).toMatchObject({ id, text: `4 FIRST1\n2 SECOND2\n${TYPED}\n3 THIRD3` });
  });

  it("asks nothing about the row it answers, whatever was decided on that", () => {
    const id = put(TEXT);
    const unread = order(id).order.lines.find(({ sku }) => !sku)!;
    desk().decide(id, unread.id, { removed: true });
    desk().correctText(id, `4 FIRST1\n2 SECOND2\n${TYPED}\n3 THIRD3`);
    expect(sold(id)).toHaveLength(3);
    expect(again(id)).toEqual([]);
  });

  it("asks nothing about what was typed in either, when the order went out before without it", () => {
    const id = put(TEXT);
    expect(desk().approveOrder(id)).not.toBeNull();
    desk().revise(id);
    desk().correctText(id, `4 FIRST1\n2 SECOND2\n${TYPED}\n3 THIRD3`);
    expect(sold(id)).toHaveLength(3);
    expect(again(id)).toEqual([]);
    const quote = desk().approveOrder(id)!;
    expect(quote).toMatchObject({ revision: 2 });
    expect(quote.lines).toHaveLength(3);
  });
});

describe("a word put right", () => {
  it("takes decisions along with their words when rows are put in above them or taken out", () => {
    const id = put("4 FIRST1\n2 SECOND2\n6 THIRD3");
    desk().decide(id, "L2", { price: 15 });
    desk().decide(id, "L3", { qty: 7 });
    desk().correctText(id, "8 FOURTH4\n1 FOURTH4\n2 SECOND2\n6 THIRD3");
    expect(sold(id)).toEqual([
      [8, "FOURTH4", 13.52],
      [1, "FOURTH4", 13.52],
      [2, "SECOND2", 15],
      [7, "THIRD3", 13.52],
    ]);
    expect(again(id)).toEqual([]);
  });

  it("keeps a decision on a row that still asks for the same", () => {
    const id = put("4 FIRST1 breakr\n2 SECOND2");
    desk().decide(id, "L1", { price: 14 });
    desk().correctText(id, "4 FIRST1 breaker\n2 SECOND2");
    expect(sold(id)[0]).toEqual([4, "FIRST1", 14]);
    expect(again(id)).toEqual([]);
  });

  it("asks to look again where a row asks for something else now, and says that the text is why", () => {
    const id = put("4 FIRST1\n2 SECOND2");
    desk().decide(id, "L1", { price: 14 });
    desk().correctText(id, "40 FIRST1\n2 SECOND2");
    expect(sold(id)[0]).toEqual([40, "FIRST1", 13.52]);
    expect(again(id)).toEqual([1]);
    expect(order(id).again).toBe("The text changed since you decided on line 1. Look at it again.");
    desk().decide(id, "L1", { price: 15 });
    expect(again(id)).toEqual([]);
  });

  it("lets a decision go with the row it was about", () => {
    const id = put("4 FIRST1\n2 SECOND2");
    desk().decide(id, "L1", { price: 14 });
    desk().correctText(id, "2 SECOND2");
    expect(sold(id)).toEqual([[2, "SECOND2", 13.52]]);
    expect(again(id)).toEqual([]);
  });

  it("keeps the account, what was said on the phone, and the lines added by hand", () => {
    const said = "we also talked about the grey one";
    const id = put(`4 FIRST1\n${said}\nthanks`);
    const words = { start: 9, end: 9 + said.length };
    desk().setDetails(id, { po: "7788", delivery: "will-call" });
    desk().addLine(id, { skuId: "TST-SECOND2", qty: 2, span: words });
    desk().addLine(id, { skuId: "TST-FOURTH4", qty: 9 });
    desk().correctText(id, `PLS QUOTE\n4 FIRST1\n${said}\nthanks`);
    const { order: now, result, doc } = order(id);
    expect(now.customer?.id).toBe("C-1");
    expect(result.header.po?.value).toBe("7788");
    expect(sold(id)).toEqual([
      [4, "FIRST1", 13.52],
      [2, "SECOND2", 13.52],
      [9, "FOURTH4", 13.52],
    ]);
    const { source } = now.lines[1];
    expect(doc.text.slice(source.start, source.end)).toBe(said);
  });

  it("keeps a line added for words that are gone, as something they asked for on the phone", () => {
    const id = put("4 FIRST1\nwe also talked about the grey one\nand the frobnicator");
    desk().addLine(id, { skuId: "TST-SECOND2", qty: 2, span: { start: 9, end: 42 } });
    desk().addLine(id, { qty: 3, span: { start: 51, end: 62 } }, { notCarried: true });
    desk().correctText(id, "4 FIRST1");
    const { lines } = order(id).order;
    expect(lines.map(({ sku, qty }) => [qty, sku?.mpn ?? null])).toEqual([[4, "FIRST1"], [2, "SECOND2"], [3, null]]);
    expect(lines[2].source.text).toBe("3 frobnicator");
  });

  // The second one is read as the end of the row above it.
  it.each(["we also talked about the grey one", "the grey one"])("asks about words that were added by hand and are a line now that they are put right: %s", (said) => {
    const id = put(`4 FIRST1\n${said}`);
    desk().addLine(id, { skuId: "TST-SECOND2", qty: 2, span: { start: 9, end: 9 + said.length } });
    expect(order(id).again).toBeUndefined();
    desk().correctText(id, "4 FIRST1\n2 THIRD3");
    const { again: asked, readiness } = order(id);
    expect(sold(id).map(([qty, mpn]) => [qty, mpn])).toEqual([[4, "FIRST1"], [2, "THIRD3"], [2, "SECOND2"]]);
    expect(asked).toBe("The text changed since you decided on line 2. Look at it again.");
    expect(readiness).toEqual({ kind: "look", lineIds: ["L2"] });
  });

  it("goes back in one press, and back to what came in from the text itself", () => {
    const id = put("4 FIRST1\n2 SECOND2");
    desk().decide(id, "L1", { price: 14 });
    const undo = undoable([id], () => void desk().correctText(id, "40 FIRST1\n2 SECOND2"));
    undo();
    expect(sold(id)[0]).toEqual([4, "FIRST1", 14]);
    desk().correctText(id, "4 FIRST1\n2 SECOND2\n1 THIRD3");
    expect(sold(id)).toHaveLength(3);
    desk().correctText(id, "4 FIRST1\n2 SECOND2");
    expect(desk().work[id].text).toBeUndefined();
    expect(sold(id)[0]).toEqual([4, "FIRST1", 14]);
  });

  it("stays when the choices on the order are started over", () => {
    const id = put("4 FIRST1");
    desk().decide(id, "L1", { price: 14 });
    desk().correctText(id, "4 FIRST1\n3 THIRD3");
    desk().restart(id);
    desk().setCustomer(id, "C-1");
    expect(sold(id)).toEqual([[4, "FIRST1", 13.52], [3, "THIRD3", 13.52]]);
  });

  it("leaves a filed order alone until it is revised, and takes in no more than one order holds", () => {
    const id = put("4 FIRST1");
    expect(desk().correctText(id, Array.from({ length: 1501 }, () => "1 FIRST1").join("\n"))).toMatchObject({ title: expect.stringContaining("1,501 lines") });
    expect(sold(id)).toHaveLength(1);
    desk().approveOrder(id);
    desk().correctText(id, "5 FIRST1");
    expect(sold(id)).toEqual([[4, "FIRST1", 13.52]]);
    desk().revise(id);
    desk().correctText(id, "5 FIRST1");
    expect(sold(id)[0][0]).toBe(5);
  });

  it("works on a request that came with the app, at its own address", () => {
    desk().setBook(null);
    const came = docOf(desk(), "RFQ-2041")!;
    desk().open(came);
    const lines = order("RFQ-2041").order.lines.length;
    desk().correctText("RFQ-2041", `${came.text}\n3 ea QO230`);
    expect(desk().docs).toHaveLength(0);
    expect(order("RFQ-2041").order.lines).toHaveLength(lines + 1);
    expect(docOf(desk(), "RFQ-2041")!.text).toBe(came.text);
  });
});
