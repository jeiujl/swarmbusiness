import { describe, expect, it } from "vitest";
import { withRemarks, saidBesides } from "@/components/order/remarks";
import { CUSTOMERS } from "@/data/customers";
import { DEMO_BOOK } from "@/lib/book";
import { assemble, newWork, type OpenOrder, type Work } from "@/lib/desk";
import { money } from "@/lib/format";
import type { SourceDoc } from "@/lib/types";

/** What the page offers for the sentences no line uses. */

const DORSEY = CUSTOMERS.find(({ name }) => name.startsWith("Dorsey"))!;
const EXEMPT = CUSTOMERS.find(({ taxExempt }) => taxExempt)!;

const MESSAGE = [
  "This is for the Wexler warehouse, tax exempt, will send cert",
  "4 c230a",
  "charge it to dorsey",
  "what did we pay for the c230a last time",
].join("\n");

let made = 0;
function open(text: string, work: Partial<Work> = {}, from: SourceDoc["from"] = null): OpenOrder {
  const doc: SourceDoc = {
    id: `P-${++made}`, origin: "paste", channel: "email", title: "Parts", from, receivedAt: "2027-01-12T15:00:00.000Z", text,
  };
  return assemble(doc, { ...newWork(DEMO_BOOK, 0), ...work }, {}, DEMO_BOOK);
}
const said = (order: OpenOrder) => saidBesides(order).map(({ words, note, step }) => ({ words, note, step: step?.kind ?? null }));

describe("also in the message", () => {
  it("quotes each sentence with what follows from it", () => {
    expect(said(open(MESSAGE))).toEqual([
      { words: expect.stringContaining("tax exempt"), note: "The quote charges sales tax until the certificate is on file.", step: null },
      { words: "charge it to dorsey", note: null, step: "account" },
      { words: "what did we pay for the c230a last time", note: null, step: "reply" },
    ]);
  });

  it("says that the account is used, and knows what it paid", () => {
    const order = open(MESSAGE, { customerId: DORSEY.id });
    const [, account, question] = saidBesides(order);
    expect(account).toMatchObject({ note: "The quote is for Dorsey Mechanical.", step: null });
    const sku = order.order.lines[0].sku!;
    const paid = money(DORSEY.lastPaid[sku.id].price);
    expect(question.note).toContain(`They paid ${paid} for ${sku.mpn}`);
    expect(question.step).toMatchObject({ kind: "reply", answer: expect.stringContaining(`You paid ${paid}`) });
  });

  it("takes a question about delivery for a question", () => {
    expect(said(open("4 c230a\ncan you deliver before 8"))).toEqual([{ words: "can you deliver before 8", note: null, step: "reply" }]);
    expect(said(open("4 c230a\nDock hours are 7 AM to 2 PM."))).toMatchObject([{ step: null }]);
  });

  it("does not claim tax is charged where none is", () => {
    expect(said(open(MESSAGE, { customerId: EXEMPT.id }))[0].note).toBe("This account pays no sales tax.");
  });

  it("offers a line for goods nobody read, until one has those words", () => {
    const text = "need 10 QO120, ladders and mortar";
    const before = open(text);
    const [goods] = saidBesides(before);
    expect(goods).toMatchObject({ words: "ladders and mortar", step: { kind: "line" } });
    const span = goods.step?.kind === "line" ? goods.step.span : null;
    const after = open(text, { added: [{ id: "A1", skuId: before.order.lines[0].sku!.id, qty: 1, span: { start: span!.start, end: span!.end }, by: "Renee" }] });
    expect(saidBesides(after)).toEqual([]);
    expect(withRemarks(after).remarks).toEqual([]);
  });

  it("offers only an answer once the order is filed", () => {
    expect(said(open(MESSAGE, { approved: true })).map(({ step }) => step)).toEqual([null, null, "reply"]);
  });

  it("is nothing on a message that says nothing else", () => {
    expect(saidBesides(open("10 QO120"))).toEqual([]);
    expect(saidBesides(open("Thanks, got it."))).toEqual([]);
  });

  it("is everything they ask on a message without a part", () => {
    expect(said(open("Are you open on Friday?\n\nAnd can you deliver before 8?"))).toMatchObject([
      { words: "Are you open on Friday?", step: "reply" },
      { words: "And can you deliver before 8?", step: "reply" },
    ]);
  });
});
