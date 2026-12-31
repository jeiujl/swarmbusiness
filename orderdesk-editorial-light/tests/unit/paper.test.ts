import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { quoteFileName } from "@/lib/export/filenames";
import { quoteMessage, quoteTable, quoteText } from "@/lib/export/quote-email";
import { quoteHtml } from "@/lib/export/quote-html";
import { layoutQuote } from "@/lib/export/quote-layout";
import { QuotePdf } from "@/lib/export/quote-pdf";
import { quoteSheet } from "@/lib/export/quote-sheet";
import type { Quote } from "@/lib/types";
import { at, BRAND, event, line, longQuote, ONE_LINE, quoteOf } from "./export-fixtures";
import { collisions, placedOn, readPdf, visible } from "./export-reading";

/** Who and what the quote names on paper, and where its headings stand. */

const readQuote = (quote: Quote) => readPdf(createElement(QuotePdf, { quote, brand: BRAND }));
const sheetOf = (quote: Quote) => quoteSheet(quote, BRAND);
/** The words of the quote in each form it can leave in. */
const forms = async (quote: Quote): Promise<Record<string, string>> => ({
  pdf: (await readQuote(quote)).pages.join(" "),
  html: visible(quoteHtml(quote, BRAND)),
  table: visible(quoteTable(quote, BRAND).text),
  text: visible(quoteText(quote, BRAND)),
});

describe("a quote they took", () => {
  const won = (note?: string): Quote => ({ ...ONE_LINE, events: [...ONE_LINE.events, event("won", at(1, 14), note)] });

  it("shows the PO it was won on in every form", async () => {
    expect(sheetOf(won("PO WS-118")).facts[0]).toEqual({ label: "Your PO", value: "WS-118" });
    for (const [form, text] of Object.entries(await forms(won("PO WS-118")))) {
      expect(text, form).toContain("WS-118");
      expect(text, form).not.toContain("Not given yet");
    }
    expect(layoutQuote(sheetOf(won("PO WS-118"))).sign[1]).toMatchObject({ label: "PO number", value: ["WS-118"] });
  });

  it("says that we have the order, and does not ask for it again", () => {
    expect(sheetOf(won("PO WS-118")).toOrder).toBe("We have your order, PO WS-118. With a question, call 815-555-0140 and ask for Renee.");
    expect(sheetOf(won()).toOrder).toBe("We have your order. Send us your PO number, or call 815-555-0140 and ask for Renee.");
    // Nor does what stands under it speak of ordering.
    expect(sheetOf(won("PO WS-118")).notes).toEqual(["Stock is as of January 12, 2027."]);
    expect(sheetOf(ONE_LINE).notes[1]).toBe("Stock is as of January 12, 2027. We set it aside once you order.");
    const message = quoteMessage(won("PO WS-118"), BRAND);
    expect(message).toContain("We have your order, PO WS-118.");
    expect(message).not.toContain("To order");
  });

  it("asks again where it was revised since, or lost", () => {
    const revised: Quote = { ...won("PO WS-118"), revision: 2, events: [...won("PO WS-118").events, event("revised", at(1, 15))] };
    expect(sheetOf(revised).toOrder).toMatch(/^To order, reply with a go-ahead/);
    expect(sheetOf({ ...ONE_LINE, events: [...ONE_LINE.events, event("lost", at(1, 14), "Price")] }).toOrder).toMatch(/^To order, reply with your PO number/);
  });
});

describe("somebody without an account", () => {
  const NOBODY = { id: null, name: "Counter sale", address: [], terms: "Due on receipt", tier: "counter" as const };
  const walkIn = (more: Partial<Quote> = {}): Quote => quoteOf([line(1)], { customer: NOBODY, contact: null, po: null, job: null, needBy: null, ...more });
  const parties = (quote: Quote) => sheetOf(quote).parties.slice(0, 2);

  it("is named with the company and the address they gave", () => {
    expect(parties(walkIn({ customer: { ...NOBODY, name: "Lakeside Dental" }, contact: "Theo Lindgren", shipTo: "410 Shore Drive, Loves Park, IL 61111" }))).toEqual([
      { label: "Quote for", lines: ["Lakeside Dental", "Attention Theo Lindgren"] },
      { label: "Ship to", lines: ["Lakeside Dental", "410 Shore Drive", "Loves Park, IL 61111"] },
    ]);
  });

  it("is named with their own name when that is all we have", () => {
    const quote = walkIn({ contact: "Theo Lindgren" });
    expect(parties(quote)).toEqual([
      { label: "Quote for", lines: ["Theo Lindgren"] },
      { label: "Ship to", lines: ["Theo Lindgren", "Address not given yet"] },
    ]);
    expect(quoteFileName(quote, "pdf")).toBe("Q-10432 Theo Lindgren.pdf");
    expect(quoteHtml(quote, BRAND)).not.toContain("Counter sale");
  });

  it("is a counter sale without any name, and goods never ship to that", () => {
    expect(parties(walkIn())).toEqual([
      { label: "Quote for", lines: ["Counter sale"] },
      { label: "Ship to", lines: ["Address not given yet"] },
    ]);
    expect(parties(walkIn({ delivery: "will-call" }))[1].label).toBe("Pick up at");
  });
});

it("says how to order without a page to sign where there is none", () => {
  expect(quoteText(ONE_LINE, BRAND)).toContain("To order, reply with your PO number, or call 815-555-0140 and ask for Renee.");
  expect(sheetOf(ONE_LINE).toOrder).toBe("To order, reply with your PO number, call 815-555-0140 and ask for Renee, or sign below and send this page back.");
});

it("does not write a person's name twice", () => {
  const self = quoteOf([line(1)], { customer: { ...ONE_LINE.customer, name: "Mike Dorsey", address: ["2214 Kilburn Avenue"] }, contact: "Mike Dorsey" });
  expect(sheetOf(self).parties[0].lines).toEqual(["Mike Dorsey", "2214 Kilburn Avenue"]);
});

describe("what is not on the quote", () => {
  const without = (...notQuoted: Quote["notQuoted"]) => quoteOf([line(1)], { notQuoted });
  const file = (text: string) => ({ text, reason: "Could not be read" });

  it("is cut between two words when it is a whole paragraph", () => {
    const [{ text }] = sheetOf(without({ text: "sprocket ".repeat(60), reason: "Not in our catalog, sourcing" })).notQuoted;
    expect(text).toMatch(/^(?:sprocket )+sprocket…$/);
    expect(text.length).toBeLessThanOrEqual(240);
  });

  it("asks in the mail what a file says, and does not call it an item", () => {
    const message = quoteMessage(without(file("po.xls")), BRAND);
    expect(message).toContain("I could not read po.xls. Can you type what it says into your reply?");
    expect(message).not.toMatch(/items? you asked for/);
    expect(quoteMessage(without(file("po.xls"), file("list.doc")), BRAND)).toContain("I could not read po.xls and list.doc. Can you type what they say into your reply?");
  });

  it("counts only the goods beside it", () => {
    const message = quoteMessage(without(file("po.xls"), { text: "2 wall clocks", reason: "Not in our catalog, sourcing" }), BRAND);
    expect(message).toContain("1 item you asked for is not on this quote. The list is under the lines.");
    expect(message).toContain("I could not read po.xls.");
  });
});

describe("the customer's own headings", () => {
  const PANELS = quoteOf([
    line(1, { under: "Panel A", mpn: "QO115" }),
    line(2, { under: "Panel A", mpn: "QO120" }),
    line(3, { under: "Panel B", mpn: "QO130" }),
  ]);

  it("stand over their lines in every form", async () => {
    for (const [form, text] of Object.entries(await forms(PANELS))) {
      const order = ["Panel A", "QO115", "QO120", "Panel B", "QO130"].map((words) => text.indexOf(words));
      expect(order.every((place) => place >= 0), `${form}: ${order}`).toBe(true);
      expect([...order].sort((a, b) => a - b), form).toEqual(order);
      expect(text.split("Panel A").length, form).toBe(2);
    }
  });

  it("are left out where they tell nothing apart", () => {
    const one = quoteOf([line(1, { under: "Panel A" }), line(2, { under: "Panel A" })]);
    expect(quoteHtml(one, BRAND)).not.toContain("Panel A");
    expect(quoteText(one, BRAND)).not.toContain("Panel A");
  });

  it("go on over the next page, and never stand alone at the foot of one", async () => {
    // Every group is as long as it takes for one of them to end near the foot of a page.
    for (const size of [1, 2, 3, 5, 7]) {
      const long = longQuote(44);
      const quote = { ...long, lines: long.lines.map((one, i) => ({ ...one, under: `Release ${1 + Math.floor(i / size)}` })) };
      const { pdf, pages } = await readQuote(quote);
      const laid = layoutQuote(sheetOf(quote));
      expect(pdf.numPages).toBe(laid.pages.length);
      expect(await collisions(pdf), `groups of ${size}`).toEqual([]);
      for (const { number, rows } of laid.pages) {
        expect(rows[0].heading, "the page says what its lines belong to").toMatch(/^Release \d+(?:, continued)?$/);
        const placed = await placedOn(pdf, number);
        const foot = placed.find(({ text }) => /^Quote Q-10432, page/.test(text))!;
        expect(foot.baseline, `page ${number}, groups of ${size}`).toBeCloseTo(31.2, 0);
        const heads = placed.filter(({ text }) => /^Release \d+(?:, continued)?$/.test(text));
        const numbers = placed.filter(({ text }) => /^QO\d{3}$/.test(text));
        for (const head of heads) {
          const below = numbers.map(({ baseline }) => head.baseline - baseline).filter((gap) => gap > 0);
          expect(Math.min(...below), `${head.text} on page ${number}, groups of ${size}`).toBeLessThan(30);
        }
      }
      expect(pages.join(" ")).toContain("Release 1 ");
    }
  }, 60_000);

  it("are said again on a phone only where a list begins", () => {
    const long = longQuote(44);
    const html = quoteHtml({ ...long, lines: long.lines.map((one, i) => ({ ...one, under: i < 30 ? "Release 1" : "Release 2" })) }, BRAND);
    const heads = [...html.matchAll(/<tr class="under([^"]*)"[^>]*><th[^>]*>([^<]+)</g)].map(([, more, words]) => [words, more.trim()]);
    expect(heads.filter(([, more]) => more === "").map(([words]) => words)).toEqual(["Release 1", "Release 2"]);
    expect(heads.filter(([, more]) => more === "again").every(([words]) => /, continued$/.test(words))).toBe(true);
  });
});
