import { type Locator } from "@playwright/test";
import { expect, startsWith, test, type Desk } from "./support/app";
import { pdfText } from "./support/files";

/** The same pages in a low window, on paper, in forced colours and with the letters set wide. */

const PAGES = ["/", "/rfq/RFQ-2049", "/inbox", "/approvals", "/quotes", "/quotes/Q-10425", "/catalog", "/margin-rules", "/reports", "/roi", "/connections", "/connections/api"];

const SIZES = [
  { width: 1440, height: 900 },
  { width: 1100, height: 600 },
  { width: 720, height: 450 },
];

test("only the page scrolls, never the window around it", async ({ desk, page }) => {
  test.slow();
  for (const path of PAGES) {
    await desk.go(path);
    for (const size of SIZES) {
      await page.setViewportSize(size);
      const beyond = await page.evaluate(() => document.documentElement.scrollHeight - document.documentElement.clientHeight);
      expect(beyond, `${path} at ${size.width} by ${size.height}`).toBe(0);
    }
  }
});

/** What the browser's own Print makes of a page. */
async function printed(desk: Desk, path: string) {
  await desk.go(path);
  if (path.startsWith("/rfq/")) await desk.reviewed();
  await expect(desk.main).not.toContainText(/Reading|Working it out/);
  // Without backgrounds, which is how a browser prints unless someone asks for them.
  return pdfText(await desk.page.pdf({ preferCSSPageSize: true, printBackground: false, format: "Letter" }));
}

/** The first and last thing on each page, and the most sheets it may take. */
const WHOLE: { path: string; pages: number; holds: string[] }[] = [
  { path: "/rfq/RFQ-2049", pages: 4, holds: ["Dental office build", "30-076", "Subtotal"] },
  { path: "/reports", pages: 2, holds: ["Desk summary", "Sample data"] },
  { path: "/roi", pages: 8, holds: ["Every number here", "Prepared for"] },
  { path: "/margin-rules", pages: 2, holds: ["Circuit breakers", "$5,000 or more"] },
  { path: "/quotes/erp-file", pages: 3, holds: ["Starting layouts", "Special order cost"] },
  { path: "/catalog/import", pages: 1, holds: ["Bring in a vendor's prices", "A template"] },
  { path: "/quotes", pages: 4, holds: ["Q-10431", "Q-10395"] },
];

for (const { path, pages, holds } of WHOLE) {
  test(`the browser's own Print gives all of ${path}, and nothing but the page`, async ({ desk }) => {
    const paper = await printed(desk, path);
    expect(paper.pages).toBeLessThanOrEqual(pages);
    for (const words of holds) expect(paper.text).toContain(words);
    expect(paper.text).not.toMatch(/Search or run|Mark as|Approve\b|Download PDF|Accept/);
  });
}

test("a list that draws only what is on screen prints from its first row to its last", async ({ desk }) => {
  test.slow();
  await desk.go("/catalog?q=breaker");
  const rows = Number(await desk.main.getByRole("table").getAttribute("aria-rowcount")) - 1;
  expect(rows).toBeGreaterThan(30);
  const { text } = await printed(desk, "/catalog?q=breaker");
  expect(text.match(/% margin/g)).toHaveLength(rows);
});

test("a long quote prints every line on its own sheets", async ({ desk }) => {
  const { text, pages } = await printed(desk, "/quotes/Q-10425");
  const { sheets, parts } = await desk.sheet.evaluate((section) => {
    const root = [...section.querySelectorAll("*")].find((element) => element.shadowRoot)!.shadowRoot!;
    return {
      sheets: root.querySelectorAll(".page").length,
      parts: [...root.querySelectorAll(".mpn")].map((part) => part.textContent!.replace(/\s+/g, " ").trim()),
    };
  });
  expect(pages).toBe(sheets);
  for (const part of parts) expect(text.replace(/\s/g, "")).toContain(part.replace(/\s/g, ""));
});

/** The backgrounds a browser prints without being asked. */
const inked = (locator: Locator) =>
  locator.evaluate((element) => {
    const { printColorAdjust, backgroundColor, outlineStyle } = getComputedStyle(element);
    return `${printColorAdjust === "exact" ? backgroundColor : "nothing"} ${outlineStyle}`;
  });

test("what is switched on or chosen can be told on paper", async ({ desk, page }) => {
  await page.emulateMedia({ media: "print", reducedMotion: "reduce" });
  const differ = async (what: string, on: Locator, off: Locator) =>
    expect(await inked(on.first()), what).not.toBe(await inked(off.first()));

  await desk.go("/quotes/erp-file");
  await differ("the layout", desk.main.getByRole("radio", { checked: true }), desk.main.getByRole("radio", { checked: false }));
  const names = desk.main.getByRole("switch", { name: startsWith("Column names in the first row") });
  const on = await inked(names);
  await names.click();
  await expect(names).toHaveAttribute("aria-checked", "false");
  await expect.poll(() => inked(names), "a switch").not.toBe(on);

  await desk.go("/roi");
  await differ("the size of house", desk.main.locator('[aria-pressed="true"]'), desk.main.locator('[aria-pressed="false"]'));
});

/** Everything a state can be drawn with that is left when the browser takes the colours over. */
const drawn = (locator: Locator) =>
  locator.evaluate((element) => {
    const { backgroundColor, outlineStyle } = getComputedStyle(element);
    return `${backgroundColor} ${outlineStyle}`;
  });

for (const colorScheme of ["light", "dark"] as const) {
  test(`what is chosen still shows in high contrast, ${colorScheme}`, async ({ desk, page }) => {
    await page.emulateMedia({ forcedColors: "active", colorScheme, reducedMotion: "reduce" });
    const differ = async (what: string, on: Locator, off: Locator) =>
      expect(await drawn(on.first()), what).not.toBe(await drawn(off.first()));

    await desk.go("/inbox");
    const rail = page.getByRole("navigation", { name: "Main" });
    await differ("the page you are on", rail.locator('a[aria-current="page"]'), rail.locator("a:not([aria-current])"));

    await desk.go("/roi");
    const size = desk.main.getByRole("group").filter({ has: page.locator('[aria-pressed="true"]') }).first();
    await differ("the size of house", size.locator('[aria-pressed="true"]'), size.locator('[aria-pressed="false"]'));
    const cautious = desk.main.getByRole("switch", { name: startsWith("Be cautious") });
    const before = await drawn(cautious);
    await cautious.click();
    await expect(cautious).toHaveAttribute("aria-checked", /true|false/);
    expect(await drawn(cautious), "the switch").not.toBe(before);

    // The colour the browser would have given a background is the one the page stands on.
    const ground = await desk.main.evaluate((main) => getComputedStyle(main).backgroundColor);
    await desk.go("/reports");
    const columns = desk.main.locator(".bar i");
    await expect(columns.first()).toBeVisible();
    expect(await columns.first().evaluate((bar) => getComputedStyle(bar).backgroundColor), "a column of a chart").not.toBe(ground);

    await desk.go("/rfq/RFQ-2049");
    await desk.reviewed();
    const border = await desk.nextStep.evaluate((button) => getComputedStyle(button).borderTopWidth);
    expect(border, "the edge of the main button").not.toBe("0px");
  });
}

/** The spacing a reader may set for themselves (WCAG 1.4.12), in the page and in the sheet. */
async function spreadLetters(desk: Desk) {
  await desk.page.evaluate(() => {
    const css = "*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}";
    const add = (root: Document | ShadowRoot) => {
      const style = document.createElement("style");
      style.textContent = css;
      (root instanceof Document ? root.head : root).append(style);
      root.querySelectorAll("*").forEach((element) => element.shadowRoot && add(element.shadowRoot));
    };
    add(document);
  });
}

test("with the letters set wide, the terms stay clear of the totals", async ({ desk }) => {
  await desk.go("/quotes/Q-10431");
  await expect(desk.sheet).toBeVisible();
  await spreadLetters(desk);
  const overlap = await desk.sheet.evaluate((section) => {
    const root = [...section.querySelectorAll("*")].find((element) => element.shadowRoot)!.shadowRoot!;
    const words = document.createRange();
    words.selectNodeContents(root.querySelector(".notes")!);
    return words.getBoundingClientRect().right - root.querySelector(".totals")!.getBoundingClientRect().left;
  });
  expect(overlap).toBeLessThanOrEqual(0);
});

test("with the letters set wide, the buttons beside a report stay in their column", async ({ desk }) => {
  await desk.go("/reports");
  await spreadLetters(desk);
  const files = desk.main.getByRole("region", { name: "Save or print" });
  const edge = await files.evaluate((section) => section.getBoundingClientRect().right);
  const buttons = await files.getByRole("button").evaluateAll((all) => all.map((button) => button.getBoundingClientRect().right));
  expect(Math.max(...buttons)).toBeLessThanOrEqual(edge + 1);
});
