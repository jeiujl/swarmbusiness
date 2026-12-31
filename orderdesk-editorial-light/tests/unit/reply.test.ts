import { describe, expect, it } from "vitest";
import { linesOf } from "@/components/order/line-view";
import { somethingToAsk, whatToAsk, writeReply, writerOf } from "@/components/order/reply";
import type { BookIndex } from "@/lib/book";
import { runEngine } from "@/lib/engine";
import { answersIn } from "@/lib/named-quote";
import { leftOver } from "@/lib/no-parts";
import { quoteStatus } from "@/lib/quotes";
import type { Issue, Quote, Sku } from "@/lib/types";
import { at, event, filed, NOW } from "./export-fixtures";
import { item, makeOrder, type OrderSpec } from "./make-orders";

const brand = { name: "Pecatonica Supply Co.", phone: "815-555-0140" };

const unclear: Issue = { code: "low-confidence", severity: "stop", message: "Several items fit." };
const howMany: Issue = { code: "qty-unclear", severity: "stop", message: "No quantity given." };

/** The lines of an order on a catalog that also holds these items. */
function linesWith(spec: OrderSpec, items: Sku[] = []) {
  const known = new Map(items.map((sku) => [sku.id, sku]));
  return linesOf(makeOrder("RFQ-1", spec)).map((view) => {
    const book: BookIndex = { ...view.ctx.book, sku: (id) => known.get(id ?? "") ?? view.ctx.book.sku(id) };
    return { ...view, ctx: { ...view.ctx, book } };
  });
}

function reply(spec: OrderSpec, more: { items?: Sku[]; origin?: "rfq" | "paste" } = {}) {
  const open = makeOrder(more.origin === "paste" ? "P-1" : "RFQ-1", spec);
  return writeReply({
    doc: open.doc,
    writer: writerOf(open),
    lines: linesWith(spec, more.items),
    me: "Renee Kowalczyk",
    brand,
  });
}

const FILTERS = ["16x25x1", "20x20x1"].map((dims) =>
  item(`F-${dims}`, 4, { brand: "Flanders", attrs: { dims } }),
);
const filters = { mpn: "F-16x25x1", alternatives: ["F-20x20x1"], text: "2 filters", band: "low" as const, issues: [unclear] };

describe("what to ask about a line", () => {
  const ask = (line: NonNullable<OrderSpec["lines"]>[number], items?: Sku[]) => whatToAsk(linesWith({ lines: [line] }, items)[0]);

  it("asks nothing about a line that is clear", () => {
    expect(ask({ mpn: "PLAIN1", text: "4 PLAIN1" })).toBeNull();
  });

  it("offers the choices by what tells the items apart", () => {
    expect(ask(filters, FILTERS)).toBe("“2 filters”: is that 16x25x1 or 20x20x1?");
  });

  it("falls back to part numbers when nothing on file tells them apart", () => {
    const line = { mpn: "PLAIN1", alternatives: ["PLAIN2"], text: "2 of the plain ones", band: "low" as const };
    expect(ask(line)).toBe("“2 of the plain ones”: is that Test PLAIN1 or Test PLAIN2?");
  });

  it("asks whether a single guess is right", () => {
    expect(ask({ mpn: "PLAIN1", text: "2 plan1", band: "low" })).toBe("“2 plan1”: do you mean Test PLAIN1?");
  });

  it("names the choices when their words fit several items, and none is taken for them", () => {
    const several: Issue = { code: "no-match", severity: "stop", message: "They do not say which one. Several items fit." };
    const line = { mpn: null, alternatives: ["F-16x25x1", "F-20x20x1"], text: "2 filters", issues: [several] };
    expect(ask(line, FILTERS)).toBe("“2 filters”: is that 16x25x1 or 20x20x1?");
  });

  it("asks for a number or a label when nothing on file fits", () => {
    expect(ask({ mpn: null, text: "need 2 of these" })).toBe(
      "“need 2 of these”: can you send the part number, or a photo of the label?",
    );
  });

  it("asks how many, on its own and after which one", () => {
    expect(ask({ mpn: "PLAIN1", text: "PLAIN1", issues: [howMany] })).toBe("“PLAIN1”: how many do you need?");
    expect(ask({ ...filters, issues: [unclear, howMany] }, FILTERS)).toBe(
      "“2 filters”: is that 16x25x1 or 20x20x1? And how many do you need?",
    );
  });

  it("leaves short stock and thin prices to us", () => {
    expect(ask({ mpn: "SHORT1", qty: 10, text: "10 SHORT1" })).toBeNull();
    expect(ask({ mpn: "PLAIN1", qty: 1, asked: 10.5, text: "1 PLAIN1 @ 10.50" })).toBeNull();
  });
});

describe("the message", () => {
  it("puts one question plainly, and says the rest is clear", () => {
    const { subject, body } = reply({
      title: "truck stock",
      from: { name: "Mike Dorsey", email: "mike@dorsey.example" },
      lines: [{ mpn: "PLAIN1", text: "4 PLAIN1" }, { mpn: "PLAIN2", text: "1 PLAIN2" }, { mpn: null, text: "2 whatsits" }],
    });
    expect(subject).toBe("Re: truck stock");
    expect(body).toBe(
      [
        "Hi Mike,",
        "",
        "One question before I can price all of it:",
        "",
        "“2 whatsits”: can you send the part number, or a photo of the label?",
        "",
        "The other 2 lines are clear.",
        "",
        "Renee Kowalczyk",
        "Pecatonica Supply Co., 815-555-0140",
      ].join("\n"),
    );
  });

  it("numbers several questions, so they can be answered by number", () => {
    const { body } = reply({ lines: [{ mpn: null, text: "2 whatsits" }, filters] }, { items: FILTERS });
    expect(body).toContain("2 questions before I can price all of it:");
    expect(body).toContain("1. “2 whatsits”: ");
    expect(body).toContain("2. “2 filters”: is that 16x25x1 or 20x20x1?");
    expect(body).not.toContain("clear");
  });

  it("answers a text message like one: who it is, and no signature", () => {
    const { body } = reply({
      channel: "text",
      from: { name: "Nate Abrams" },
      lines: [{ mpn: null, text: "need 2 of these" }],
    });
    expect(body.split("\n")[0]).toBe("Hi Nate, this is Renee at Pecatonica Supply Co.");
    expect(body).toContain("One question before I can price it:");
    expect(body).not.toContain("815-555-0140");
  });

  it("asks for a part when none was named", () => {
    const { body } = reply({ text: "Can you quote the usual?" });
    expect(body).toContain("I could not find a part number or a description in your message.\n");
    expect(body).toContain("Can you send me the part number, or a photo of the label on the old one?");
  });

  it("says so when they point at a picture that is not there, but only if we hold the whole message", () => {
    const spec = { text: "see pic attached\nneed 2 of these" };
    expect(reply(spec).body).toContain("You mention a picture, but none came with it.");
    expect(reply(spec, { origin: "paste" }).body).not.toContain("picture");
    expect(reply({ text: "The list is attached." }).body).toContain("You mention an attachment, but none came with it.");
  });

  it("does not pile up Re: in the subject", () => {
    expect(reply({ title: "RE: BR330" }).subject).toBe("Re: BR330");
  });
});

describe("an answer to a question of theirs", () => {
  const answering = (lines: NonNullable<OrderSpec["lines"]>, answer: string | null) => {
    const open = makeOrder("RFQ-1", { lines });
    const asked = "what did we pay last time";
    return writeReply({ doc: open.doc, writer: "Mike", lines: linesOf(open), me: "Renee Kowalczyk", brand, asked, answer });
  };

  it("quotes it, and leaves room for the answer where the cursor stands", () => {
    const { body, at } = answering([{ mpn: "PLAIN1" }], null);
    expect(body).toBe(
      "Hi Mike,\n\nYou asked: “what did we pay last time”\n\n\nRenee Kowalczyk\nPecatonica Supply Co., 815-555-0140",
    );
    expect(body.slice(0, at!)).toBe("Hi Mike,\n\nYou asked: “what did we pay last time”\n");
  });

  it("starts with the answer when the file has it, and still asks what is open", () => {
    const { body, at } = answering([{ mpn: null, text: "2 whatsits" }], "You paid $15.47 for C230A, 104 days ago.");
    expect(body).toContain("last time”\nYou paid $15.47 for C230A, 104 days ago.\n\nOne question before I can price it:");
    expect(body.slice(0, at!)).toMatch(/104 days ago\.$/);
  });
});

describe("an answer to a message without a part", () => {
  const sent = filed("Q-10432", at(1, 12), {}, event("sent", at(1, 12)));
  const back = (text: string, more: { quote?: Quote; po?: string; asked?: string; title?: string } = {}) => {
    const open = { ...makeOrder("P-1", { text, title: more.title }), result: runEngine({ text, receivedAt: "2027-01-12T10:30:00" }) };
    const [about] = more.quote ? answersIn(open, [more.quote]) : [];
    return writeReply({
      doc: open.doc,
      writer: "Mike",
      lines: [],
      me: "Renee Kowalczyk",
      brand,
      asked: more.asked,
      about: about && { answer: about, status: quoteStatus(more.quote!, NOW), po: more.po ?? null },
      left: leftOver(open),
    }).body;
  };

  it("thanks them for a yes, and names the quote and their PO", () => {
    expect(back("Go ahead with Q-10432, PO 5512", { quote: sent, po: "5512" })).toContain("Thank you. I have your order on quote Q-10432, PO 5512.");
    expect(back("Go ahead with Q-10432", { quote: sent })).toContain("Thank you. I have your order on quote Q-10432.");
  });

  it("promises the next version where they want a change, and asks where they say nothing", () => {
    expect(back("Q-10432 is fine but make it 12 of the breakers.", { quote: sent })).toContain(
      "You wrote “Q-10432 is fine but make it 12 of the breakers”.\n\nI will change quote Q-10432 and send you the new one.",
    );
    expect(back("Q-10432", { quote: sent })).toContain("You mention quote Q-10432. What can I do for you on it?");
  });

  it("answers a question, whoever pressed the button, and leaves the greeting out of it", () => {
    expect(back("Hi Renee, are you open on Friday?")).toContain("You asked: “are you open on Friday?”\n");
    expect(back("Hi Renee, are you open on Friday?", { asked: "Hi Renee, are you open on Friday?" })).toContain("You asked: “are you open on Friday?”\n");
    expect(back("Hi Renee, are you open on Friday?")).not.toContain("part number");
  });

  it("does not ask for a part number where they have trouble with an order", () => {
    const body = back("The switch you sent is cracked.");
    expect(body).toContain("You wrote “The switch you sent is cracked”.\n\nI will look into it and get back to you.");
    expect(body).not.toContain("part number");
  });

  it("asks for the quote where nothing here goes by its number, and for the number where they send a PO alone", () => {
    const ours = "Re: Quote Q-10432 from Pecatonica Supply Co.";
    expect(back("PO 5512\n\nThanks,\nMike", { title: ours })).toContain("Thank you for your order, PO 5512. I could not find quote Q-10432 here. Can you send me a copy of it?");
    expect(back("Is Q-10432 still good?")).toContain("You wrote “Is Q-10432 still good?”\n\nI could not find quote Q-10432 here. Can you send me a copy of it?");
    expect(back("Here is our PO 5512 for the job")).toContain("Thank you. I have your PO 5512. Which quote is it for? The number or the date is enough.");
  });

  it("says that what they point at did not come through", () => {
    expect(back("See tab 2 for the parts")).toContain("You wrote “See tab 2 for the parts”, but I could not find a part number or a description in what came with it.");
    expect(back("Need two of these\n\n[Picture in the message: IMG_1.jpg]")).toContain("I could not read the picture in your message.");
  });
});

describe("who it goes to", () => {
  const writer = (name: string | null) => writerOf(makeOrder("RFQ-1", { from: name ? { name } : null }));

  it("uses the first name, and the whole name when it starts with an initial", () => {
    expect(writer("Mike Dorsey")).toBe("Mike");
    expect(writer("W. Hagemann")).toBe("W. Hagemann");
    expect(writer(null)).toBeNull();
  });

  it("goes to whoever a person put down as the contact", () => {
    const open = makeOrder("RFQ-1", { from: { name: "Kathy Ross" } });
    const header = { ...open.result.header, contact: "Jim Dale", byHand: ["contact" as const] };
    expect(writerOf({ doc: open.doc, result: { ...open.result, header } })).toBe("Jim");
    expect(writerOf({ doc: open.doc, result: { ...open.result, header: { ...header, contact: null } } })).toBeNull();
  });

  it("greets nobody by name when nobody signed", () => {
    expect(reply({ from: null, text: "need a price" }).body.split("\n")[0]).toBe("Hello,");
  });
});

describe("whether there is anything to ask", () => {
  it("is so with an open question or no lines at all, and not on a clear order", () => {
    expect(somethingToAsk([])).toBe(true);
    expect(somethingToAsk(linesWith({ lines: [{ mpn: "PLAIN1" }, { mpn: null }] }))).toBe(true);
    expect(somethingToAsk(linesWith({ lines: [{ mpn: "PLAIN1" }] }))).toBe(false);
  });
});
