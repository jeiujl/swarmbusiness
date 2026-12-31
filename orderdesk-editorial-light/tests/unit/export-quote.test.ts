import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { seedQuotes } from "@/lib/desk";
import { eml } from "@/lib/export/eml";
import { quoteEmail, quoteMessage, quoteTable, quoteText } from "@/lib/export/quote-email";
import { quoteHtml } from "@/lib/export/quote-html";
import { layoutQuote } from "@/lib/export/quote-layout";
import { QuotePdf } from "@/lib/export/quote-pdf";
import { quoteSheet } from "@/lib/export/quote-sheet";
import { shipToLines } from "@/lib/export/ship-to";
import { money } from "@/lib/format";
import type { Quote } from "@/lib/types";
import {
  BRAND,
  line,
  LONG_BRAND,
  longNames,
  longQuote,
  ONE_LINE,
  quoteOf,
  SECRETS,
  TYPICAL,
} from "./export-fixtures";
import { collisions, packed, placedOn, readPdf, visible } from "./export-reading";

const readQuote = (quote: Quote, brand = BRAND) => readPdf(createElement(QuotePdf, { quote, brand }));

const fromBase64 = (text: string) => Buffer.from(text, "base64").toString("utf8");

/** Every form a customer can receive, as the text someone could dig out of it. */
async function everyForm(quote: Quote): Promise<Record<string, string>> {
  const { pages, info } = await readQuote(quote);
  const mail = quoteEmail(quote, BRAND);
  const draft = eml({ ...mail, to: ["mike@dorsey.example"], attachments: [] }, quote.id);
  return {
    pdf: pages.join(" "),
    "pdf metadata": info,
    html: quoteHtml(quote, BRAND),
    "copied table": quoteTable(quote, BRAND).text,
    "copied text": quoteText(quote, BRAND),
    message: quoteMessage(quote, BRAND),
    "mail html": mail.html,
    "mail text": mail.text,
    draft: draft + draft.split("\r\n\r\n").map(fromBase64).join(" "),
  };
}

describe("what a customer receives", () => {
  it("never carries cost, margin, vendor, exception or notice, in any form", async () => {
    const secrets = [
      SECRETS.vendor,
      SECRETS.reason,
      SECRETS.approvedBy,
      SECRETS.notice,
      SECRETS.category,
      "7.777",
      "7.78",
      "0.419",
      "41.9",
      "31.31",
      "credit-hold",
      "last-paid",
    ];
    for (const [form, text] of Object.entries(await everyForm(TYPICAL))) {
      for (const secret of secrets) expect(text, `${secret} in ${form}`).not.toContain(secret);
      expect(text, form).not.toMatch(/\b(margin floor|below floor|exception|vendor|recovered|our cost|unit cost)\b/i);
      expect(text, form).not.toContain("<!--");
    }
  });

  it("says the same thing in every form, to the cent", async () => {
    const forms = await everyForm(TYPICAL);
    for (const form of ["pdf", "html", "copied table", "copied text", "mail html", "mail text"]) {
      const text = visible(forms[form]);
      for (const { mpn, extended, unitPrice } of TYPICAL.lines) {
        expect(text, form).toContain(mpn);
        expect(text, form).toContain(money(unitPrice).slice(1));
        expect(text, form).toContain(money(extended).slice(1));
      }
      expect(text, form).toContain(money(TYPICAL.totals.subtotal));
      expect(text, form).toContain(money(TYPICAL.totals.tax));
      expect(text, form).toContain(money(TYPICAL.totals.total));
      expect(text, form).toContain("In place of Littelfuse FLNR030.");
      expect(text, form).toContain('2 bx unicorn clamps 1/2"');
      expect(text, form).toContain("EPA Section 608");
    }
  });

  it("adds up", () => {
    const { subtotal, freight, tax, total } = TYPICAL.totals;
    const lines = TYPICAL.lines.reduce((sum, l) => sum + Math.round(l.extended * 100), 0);
    expect(lines).toBe(Math.round(subtotal * 100));
    expect(Math.round((subtotal + freight + tax) * 100)).toBe(Math.round(total * 100));
  });

  it("holds for the quotes on file", async () => {
    const quotes = seedQuotes().slice(0, 12);
    expect(quotes).toHaveLength(12);
    for (const quote of quotes) {
      const { pdf, pages } = await readQuote(quote);
      expect(pdf.numPages).toBe(layoutQuote(quoteSheet(quote, BRAND)).pages.length);
      expect(await collisions(pdf), quote.id).toEqual([]);
      const text = pages.join(" ");
      expect(text).toContain(money(quote.totals.total));
      for (const l of quote.lines) expect(text.replace(/ /g, "")).toContain(l.mpn.replace(/ /g, ""));
      const html = quoteHtml(quote, BRAND);
      for (const l of quote.lines) {
        if (l.vendor) expect(html).not.toContain(l.vendor);
        if (l.exception) expect(html).not.toContain(l.exception.reason);
      }
      for (const notice of quote.notices) expect(html).not.toContain(notice.note);
    }
  }, 30_000);
});

/** The footer stands on the same line of every page, with nothing under it. */
async function expectFeetInPlace(pdf: Awaited<ReturnType<typeof readQuote>>["pdf"], which: string) {
  for (let n = 1; n <= pdf.numPages; n++) {
    const placed = await placedOn(pdf, n);
    const foot = placed.find(({ text }) => /^Quote Q-10432, page/.test(text))!;
    expect(foot.baseline, `page ${n} of ${pdf.numPages}, ${which}`).toBeCloseTo(31.2, 0);
    expect(Math.min(...placed.map(({ baseline }) => baseline))).toBeCloseTo(foot.baseline, 1);
  }
}

describe("the quote on paper", () => {
  it("fits one page when it can", async () => {
    for (const quote of [ONE_LINE, TYPICAL]) expect((await readQuote(quote)).pages).toHaveLength(1);
  });

  it("sets availability in two lines only when that spares the customer a page", () => {
    const wide = { description: "BREAKER 1P 20A 120/240V 10KAIC PLUG-ON HOMELINE HOM" };
    const order = (count: number) => {
      const lines = Array.from({ length: count }, (_, i) => line(i + 1, wide));
      const { pages } = layoutQuote(quoteSheet(quoteOf(lines), BRAND));
      const inLines = pages.flatMap(({ rows }) => rows.map((row) => (row.kind === "line" ? row.availability.length : 0)));
      return { pages: pages.length, inLines: [...new Set(inLines)] };
    };
    expect(order(4)).toEqual({ pages: 1, inLines: [1] });
    expect(order(8)).toEqual({ pages: 1, inLines: [2] });
    expect(order(30)).toEqual({ pages: 3, inLines: [1] });
  });

  it("carries 38 lines over with the table header on every page and the totals in company", async () => {
    const quote = longQuote(38);
    const { pages } = await readQuote(quote);
    const laid = layoutQuote(quoteSheet(quote, BRAND));
    expect(pages.length).toBeGreaterThan(1);
    expect(pages).toHaveLength(laid.pages.length);
    pages.forEach((text, i) => {
      expect(text).toMatch(/Item Availability Qty Unit Price Extended/);
      expect(text).toContain(`page ${i + 1} of ${pages.length}`);
      expect(text.includes("Total")).toBe(i === pages.length - 1);
    });
    // Every line is on exactly one page, whole, and in order.
    const order = laid.pages.flatMap((page) =>
      page.rows.flatMap((row) => (row.kind === "line" ? [Number(row.line.position)] : [])),
    );
    expect(order).toEqual(quote.lines.map((l) => l.position));
    for (const page of laid.pages) {
      const text = pages[page.number - 1].replace(/ /g, "");
      for (const row of page.rows) {
        if (row.kind === "line") expect(text).toContain((row.line.mpn + row.line.brand).replace(/ /g, ""));
      }
    }
    expect(laid.pages.at(-1)!.rows.length).toBeGreaterThanOrEqual(2);
  });

  it("never pushes the foot of a page down, whatever the lines are like", async () => {
    // A small repeatable generator, so a failure can be looked at again.
    let seed = 7;
    const random = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const words = "BREAKER CONTACTOR 3P 40A 24V COIL DIN RAIL MOUNT NEMA 3R ENCLOSURE STAINLESS WASHER".split(" ");
    const some = (most: number) =>
      Array.from({ length: 1 + Math.floor(random() * most) }, () => words[Math.floor(random() * words.length)]).join(" ");

    for (let round = 0; round < 25; round++) {
      const quote = quoteOf(
        Array.from({ length: 1 + Math.floor(random() * 45) }, (_, i) =>
          line(i + 1, {
            mpn: random() > 0.9 ? "LONG-CATALOG-NUMBER-WITH-MANY-OPTIONS-24VDC-3P/XT" : `P${i}`,
            description: some(22),
            availability: random() > 0.7 ? "1,250 now, 750 in 12 days" : "In stock, Rockford",
            ...(random() > 0.7 ? { substitution: { kind: "stand-in" as const, note: some(40) } } : {}),
            ...(random() > 0.95 ? { compliance: "epa-608" as const } : {}),
          }),
        ),
        {
          notQuoted: Array.from({ length: Math.floor(random() * 6) }, () => ({
            text: some(30).toLowerCase(),
            reason: "Left off at approval",
          })),
        },
      );
      const { pdf } = await readQuote(quote);
      expect(pdf.numPages).toBe(layoutQuote(quoteSheet(quote, BRAND)).pages.length);
      await expectFeetInPlace(pdf, `round ${round}`);
    }
  }, 60_000);

  it("runs nothing together and loses nothing when names, numbers and addresses are long", async () => {
    const pixel =
      "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    const quote = longNames(longQuote(38));
    for (const brand of [BRAND, LONG_BRAND, { ...LONG_BRAND, logo: pixel }]) {
      const { pdf, pages } = await readQuote(quote, brand);
      expect(pdf.numPages).toBe(layoutQuote(quoteSheet(quote, brand)).pages.length);
      expect(await collisions(pdf)).toEqual([]);
      await expectFeetInPlace(pdf, brand.name);
      const [front] = pages.map(packed);
      const { customer, contact, po, job } = quote;
      for (const text of [brand.name, brand.email, brand.phone, ...brand.address, ...customer.address, contact, po, job]) {
        expect(front).toContain(packed(text!));
      }
      for (const { extended } of quote.lines) expect(pages.join(" ")).toContain(money(extended).slice(1));
    }
  });

  it("prints a revision as one, and names the pick-up counter for will call", async () => {
    const { pages } = await readQuote({ ...ONE_LINE, revision: 2, delivery: "will-call" });
    expect(pages[0]).toContain("Revision 2");
    expect(pages[0]).toContain("Quote Q-10432, revision 2, page 1 of 1");
    expect(pages[0]).toContain("Pick up at Rockford branch");
  });

  it("gives the number of the branch until the company sets its own", () => {
    const madison = quoteOf([line(1)], { branch: "MSN" });
    const phones = (brand = BRAND) => JSON.stringify(quoteSheet(madison, brand)).match(/\d{3}-555-01\d\d/g) ?? [];
    expect(phones()).toContain("608-555-0172");
    expect(new Set(phones({ ...BRAND, phone: "414-555-0123" }))).toEqual(new Set(["414-555-0123"]));
  });

  it("tells the customer what to do about each item that is not quoted, and why it is not", () => {
    const reasons = ["Not in our catalog, sourcing", "Not clear which item", "Could not be read", "You took this off", "Left off at approval", "Something older"];
    const { notQuoted } = quoteSheet(quoteOf([line(1)], { notQuoted: reasons.map((reason) => ({ text: "2 of these", reason })) }), BRAND);
    expect(notQuoted.map(({ reason }) => reason)).toEqual([
      "We do not stock this. Ask us to find a source and a price.",
      "We could not tell which item this is. Send us the part number or a photo and we will price it.",
      "We could not read this. Send us what it says in the text of an email and we will price it.",
      "Left off, as you asked. Call us if you need it after all.",
      "Not included. Call us if you still need it.",
      "Not included. Call us if you still need it.",
    ]);
  });

  it("ships to the address on the request when it is not the account's own", () => {
    const sheet = quoteSheet({ ...ONE_LINE, shipTo: "Harlem Road school, 4400 Harlem Road, Loves Park, IL 61111" }, BRAND);
    expect(sheet.parties[1]).toEqual({
      label: "Ship to",
      lines: ["Dorsey Mechanical", "Harlem Road school", "4400 Harlem Road", "Loves Park, IL 61111"],
    });
  });

  it("keeps the account's address when the request only says where on the premises, or when", () => {
    const own = ["2214 Kilburn Avenue", "Rockford, IL 61101"];
    const ship = (shipTo: string, address = own) =>
      shipToLines({ ...ONE_LINE, shipTo, customer: { ...ONE_LINE.customer, address } });
    expect(ship("our shop, one drop")).toEqual([...own, "One drop"]);
    expect(ship("Dock B, 7 AM to 2 PM")).toEqual([...own, "Dock B", "7 AM to 2 PM"]);
    expect(ship("our shop")).toEqual(own);
    expect(ship("Harlem Road school, back door")).toEqual(["Harlem Road school", "Back door"]);
    expect(ship("our shop, one drop", [])).toEqual(["Our shop", "One drop"]);
  });
});

describe("a hostile request", () => {
  const nasty = `<script>alert("x")</script><img src=x onerror=alert(1)> & 'quotes'`;
  const quote = quoteOf([line(1, { description: nasty, mpn: "<b>QO120</b>", availability: `"><svg onload=1>` })], {
    contact: `<i>Mike</i>`,
    job: `</title><script>1</script>`,
    po: `" onmouseover="1`,
    sourceTitle: `<script>subject</script>`,
    notQuoted: [{ text: nasty, reason: nasty }],
  });

  it("stays text in every HTML form", () => {
    for (const html of [quoteHtml(quote, BRAND), quoteTable(quote, BRAND).text, quoteEmail(quote, BRAND, nasty).html]) {
      expect(html).not.toMatch(/<script|<svg|<img src=x|<i>Mike|<b>QO120|" onmouseover="/i);
      expect(html).toContain("&lt;script&gt;");
    }
  });

  it("cannot reach the page through the branding either", () => {
    const brand = {
      ...BRAND,
      name: "<script>1</script>",
      accent: "red;}body{display:none",
      logo: `https://example.com/track.png" onload="1`,
      email: `x" onclick="1`,
    };
    const html = quoteHtml(quote, brand);
    expect(html).not.toMatch(/<script|red;|example\.com|onclick="1"/);
    expect(html).toContain("#3450b5");
  });
});
