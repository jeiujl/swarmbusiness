import { describe, expect, it } from "vitest";
import { choicesFor, needsALook, questionList, wordingOf } from "@/components/inbox/run/questions";
import { linesOf } from "@/components/order/line-view";
import { saidBesides } from "@/components/order/remarks";
import { whatToAsk } from "@/components/order/reply";
import { layOut } from "@/components/workbench/marks";
import { roomFor, unreadRowsIn } from "@/lib/attached";
import { DEFAULT_BRAND } from "@/data/company";
import { DEMO_BOOK } from "@/lib/book";
import { assemble, newWork, type OpenOrder, type Work } from "@/lib/desk";
import { quoteSheet } from "@/lib/export/quote-sheet";
import { buildQuote } from "@/lib/order";
import type { SourceDoc } from "@/lib/types";
import { RENEE } from "./make-orders";

/** What the screens say and offer about a file that nobody could read. */

const UNREAD = "[Attached: po.xls, not read: the old Excel format]";
const PICTURE = "[Picture in the message: image001.png]";
const LINES = "4 QO120\n2 QO230";

let made = 0;
function open(text: string, work: Partial<Work> = {}): OpenOrder {
  const doc: SourceDoc = {
    id: `P-${++made}`, origin: "paste", channel: "email", title: "Order", from: null, receivedAt: "2027-01-12T15:00:00.000Z", text,
  };
  return assemble(doc, { ...newWork(DEMO_BOOK, 0), ...work }, {}, DEMO_BOOK);
}

describe("room for what a file says", () => {
  it("is right below its name, so it is read as that file", () => {
    const text = `${LINES}\n\n${UNREAD}\n\n[Attached: more.wps, not read]`;
    const [first, second] = unreadRowsIn(text);
    expect(text.slice(first.start, first.end)).toBe(UNREAD);
    expect(text.slice(second.start, second.end)).toBe("[Attached: more.wps, not read]");
    const room = roomFor(text, first);
    expect(room.name).toBe("po.xls");
    expect(room.text).toBe(`${LINES}\n\n[Attached: po.xls]\n\n\n[Attached: more.wps, not read]`);
    const typed = room.text.slice(0, room.at) + "3 HOM120" + room.text.slice(room.at);
    const { lines } = open(typed).result;
    expect(lines.map(({ qty, match }) => [qty, match?.skuId ?? null])).toEqual([[4, "SQD-QO120"], [2, "SQD-QO230"], [3, "SQD-HOM120"], [1, null]]);
  });

  it("is where the page stands that has to be typed in", () => {
    const text = `${LINES}\n\n[Page 2, not read: a picture]\n\n3 HOM230`;
    const room = roomFor(text, unreadRowsIn(text)[0]);
    expect(room).toEqual({ name: "Page 2", text: `${LINES}\n\n\n\n3 HOM230`, at: LINES.length + 2 });
  });

  it("asks again when nothing was typed", () => {
    const { text } = roomFor(`${LINES}\n\n${UNREAD}`, unreadRowsIn(`${LINES}\n\n${UNREAD}`)[0]);
    expect(open(text).result.lines.at(-1)!.issues[0].message).toBe("We could not read po.xls. The order may be in it.");
  });

  it("takes no words of a customer for a file", () => {
    expect(unreadRowsIn("[4 QO120]\n[see attached]\nAttached: list.xls, not read\n[Attached: list.csv]")).toEqual([]);
  });
});

describe("a file nobody could read", () => {
  const order = open(`${LINES}\n\n${UNREAD}`);
  const [, , view] = linesOf(order);

  it("is a question of its own in the run, and a person opens it", () => {
    const question = questionList([order], [], RENEE).find(({ kind }) => kind === "unread")!;
    expect(wordingOf(question)).toEqual({
      title: "What does it say?",
      detail: "We could not read po.xls, the old Excel format. The order may be in it.",
    });
    expect(choicesFor(question, RENEE)[0].why).toBe("The quote goes out for the rest and asks them what it says.");
    expect(needsALook(question)).toBe("Somebody has to open it");
  });

  it("is asked about in a reply", () => {
    expect(whatToAsk(view)).toBe("“po.xls”: I could not read that. Can you type what it says into your reply?");
  });

  it("stands on the quote with what they can do about it, and nothing about formats", () => {
    const quote = buildQuote(order.result, {}, order.ctx, {
      id: "Q-1", revision: 1, doc: order.doc, approvedAt: new Date("2027-01-12T16:00:00Z"), by: RENEE.name, seconds: 60, touches: 1,
    });
    expect(quote.notQuoted).toEqual([{ text: "po.xls", reason: "Could not be read" }]);
    expect(quoteSheet(quote, DEFAULT_BRAND).notQuoted).toEqual([
      { text: "po.xls", isTheirs: false, isFile: true, reason: "We could not read this. Send us what it says in the text of an email and we will price it." },
    ]);
  });
});

describe("a picture in the message", () => {
  it("is named, and can be typed in when it is more than a logo", () => {
    const order = open(`${LINES}\n\n${PICTURE}`);
    const [said] = saidBesides(order);
    expect(said).toMatchObject({ words: "image001.png", note: "A picture in the message. Most of them are logos.", step: { kind: "text" } });
    const { row } = said.step as { row: { start: number; end: number } };
    expect(order.doc.text.slice(row.start, row.end)).toBe(PICTURE);
    expect(roomFor(order.doc.text, row).text).toBe(`${LINES}\n\n[Attached: image001.png]\n`);
  });

  it("offers nothing once the order is filed", () => {
    expect(saidBesides(open(`${LINES}\n\n${PICTURE}`, { approved: true }))[0].step).toBeNull();
  });
});

describe("a paper that only goes with the order", () => {
  it("is called by its name", () => {
    const said = saidBesides(open(`${LINES}\n\n[Attached: W-9.pdf, not read: a scan without text]\n[Attached: resale certificate.pdf, not read: a scan without text]`));
    expect(said.map(({ words, note, step }) => [words, note, step])).toEqual([
      ["W-9.pdf", "Attached, and not read.", null],
      ["resale certificate.pdf", "The quote charges sales tax until the certificate is on file.", null],
    ]);
  });
});

describe("the rows of files in the document", () => {
  it("are set apart from what the customer wrote", () => {
    const text = `${LINES}\n\n[Attached: list.csv]\nQTY,PART\n3,HOM120\n\n${UNREAD}`;
    const blocks = layOut(text, open(text).result);
    const kinds = blocks.map(({ kind, rows }) => [kind, rows[0].cells.flatMap(({ runs }) => runs.flatMap(({ pieces }) => pieces.map(({ text: words }) => words))).join("").trim()]);
    expect(kinds.filter(([kind]) => kind === "file")).toEqual([["file", "[Attached: list.csv]"], ["file", UNREAD]]);
    // Copying the page still gives the exact text.
    expect(blocks.flatMap(({ rows }) => rows.flatMap(({ cells }) => cells.flatMap(({ runs, gap }) => [...runs.flatMap(({ pieces }) => pieces.map(({ text: words }) => words)), gap]))).join("")).toBe(text);
  });
});
