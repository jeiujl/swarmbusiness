import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { layOut } from "@/components/workbench/marks";
import { roomFor, unreadRowsIn } from "@/lib/attached";
import { runEngine } from "@/lib/engine";
import { readDocument, readSheet } from "@/lib/intake";
import type { EngineResult } from "@/lib/types";
import { workbook } from "./make-workbook";

/** A list may go on, or only start, on another tab. */

const NOW = new Date("2027-01-12T10:30");
const PANEL = { name: "Panel A", rows: [["Qty", "Part", "Description"], ["12", "QO120", "Breaker 1P 20A"], ["4", "QO220", "Breaker 2P 20A"]] };
const HVAC = { name: "HVAC", rows: [["Item", "How many"], ["C230A", "2"], ["TRCFD405", "3"]] };

const file = (...tabs: Parameters<typeof workbook>[0]) => new File([workbook(tabs)], "takeoff.xlsx");

async function opened(...tabs: Parameters<typeof workbook>[0]): Promise<{ text: string; result: EngineResult }> {
  const read = await readDocument(file(...tabs), NOW);
  if (!read.ok) throw new Error(read.title);
  return { text: read.doc.text, result: runEngine({ text: read.doc.text, receivedAt: NOW.toISOString() }) };
}

const linesOf = ({ lines }: EngineResult) => lines.map(({ qty, match, source }) => `${qty} ${match?.skuId ?? source.text}`);
const asksOf = ({ lines }: EngineResult) => lines.flatMap(({ issues }) => issues.filter(({ severity }) => severity !== "info").map(({ message }) => message));

describe("a workbook with several tabs", () => {
  it("is read to the last one, each under its name and by its own headings", async () => {
    const { text, result } = await opened(PANEL, HVAC);
    expect(text).toBe("[Tab: Panel A]\nQty\tPart\tDescription\n12\tQO120\tBreaker 1P 20A\n4\tQO220\tBreaker 2P 20A\n\n[Tab: HVAC]\nItem\tHow many\nC230A\t2\nTRCFD405\t3");
    expect(linesOf(result)).toEqual(["12 SQD-QO120", "4 SQD-QO220", "2 PKD-C230A", "3 PKD-TRCFD405"]);
    expect(asksOf(result)).toEqual([]);
  });

  it("may have no headings at all", async () => {
    const { result } = await opened({ name: "Sheet1", rows: [["12", "QO120"], ["4", "QO220"]] }, { name: "Sheet2", rows: [["2", "C230A"]] });
    expect(linesOf(result)).toEqual(["12 SQD-QO120", "4 SQD-QO220", "2 PKD-C230A"]);
  });

  it.each([
    ["a cover sheet", { name: "Cover", rows: [["Kettle Ridge Mechanical"], ["Material request"], ["Requested by", "Owen Tibbets"], ["Date", "12/30/2026"]] }],
    ["a word about the others", { name: "Read first", rows: [["See tab 2 for the parts"]] }],
  ])("starts with %s, which is set aside and named", async (_, cover) => {
    const { text, result } = await opened(cover, HVAC);
    expect(linesOf(result)).toEqual(["2 PKD-C230A", "3 PKD-TRCFD405"]);
    expect(asksOf(result)).toEqual([]);
    expect(result.ignored.map(({ start, end, reason }) => [text.slice(start, end), reason])).toContainEqual([`[Tab: ${cover.name}]`, "A tab without goods"]);
    expect(layOut(text, result).find(({ kind }) => kind === "file")?.note).toBe("A tab without goods");
  });

  it("keeps the order apart from what a tab says about it", async () => {
    const { text, result } = await opened(PANEL, { name: "Delivery", rows: [["Please deliver to the back gate and call Owen first"]] });
    expect(linesOf(result)).toEqual(["12 SQD-QO120", "4 SQD-QO220"]);
    expect(result.remarks.map(({ start, end }) => text.slice(start, end)).join(" ")).toContain("back gate");
  });

  it("names no tab when there is only one with anything on it that anybody can see", async () => {
    const { text } = await opened(PANEL, { name: "Sheet2", rows: [] }, { name: "Old", hidden: true, rows: [["9", "QO230"]] });
    expect(text.startsWith("Qty\tPart")).toBe(true);
    expect(text).not.toMatch(/Tab|QO230/);
  });

  it("does not take the name of a tab for goods", async () => {
    const { result } = await opened({ ...PANEL, name: "2 QO230" }, { ...HVAC, name: "TRCFD455 x 6" });
    expect(linesOf(result)).toEqual(["12 SQD-QO120", "4 SQD-QO220", "2 PKD-C230A", "3 PKD-TRCFD405"]);
  });

  it("may bring a whole price list along, which does not keep the order from being read", async () => {
    const prices = { name: "Price book", rows: Array.from({ length: 1_501 }, (_, i) => [`QO${i}`, `${i}.50`]) };
    const { text, result } = await opened(PANEL, prices);
    expect(text).toMatch(/\[Tab: Price book, not read: more than 1,500 rows\]$/);
    expect(linesOf(result)).toEqual(["12 SQD-QO120", "4 SQD-QO220", "1 Price book"]);
    expect(asksOf(result)).toEqual(["We could not read Price book, more than 1,500 rows. The order may be in it."]);
    const [row] = unreadRowsIn(text);
    expect(roomFor(text, row).text).toBe(`${text.slice(0, row.start)}[Tab: Price book]\n`);
  });
});

describe("a tab with goods and a count for none of them", () => {
  const PRICES = { name: "2025 prices", rows: [["Part", "Price"], ["6201-2RS", "$8.10"], ["6203-2RS", "$9.05"], ["6204-2RS", "$10.40"], ["6205-2RS", "$11.80"]] };

  it.each([["behind the order", [PANEL, PRICES]], ["in front of it", [PRICES, PANEL]]])("is one question, and not one for each: %s", async (_, tabs) => {
    const { text, result } = await opened(...tabs);
    expect(result.lines.filter(({ match }) => match).map(({ qty, match }) => `${qty} ${match!.skuId}`)).toEqual(["12 SQD-QO120", "4 SQD-QO220"]);
    expect(asksOf(result)).toEqual(["They do not say how many of the 4 items on the tab “2025 prices” they want."]);
    expect(result.remarks).toEqual([]);
    expect(result.ignored.map(({ start, end, reason }) => [text.slice(start, end), reason])).toContainEqual([PRICES.rows.map((row) => row.join("\t")).join("\n"), "Goods without a quantity"]);
  });

  it("is read line by line when there are only a few, or when nothing else has a count", async () => {
    const few = { name: "Truck 2", rows: [["C230A"], ["TRCFD405"]] };
    expect(linesOf((await opened(PANEL, few)).result)).toEqual(["12 SQD-QO120", "4 SQD-QO220", "1 PKD-C230A", "1 PKD-TRCFD405"]);
    expect((await opened(few, PRICES)).result.lines).toHaveLength(6);
  });
});

describe("a cover sheet", () => {
  it("may say what the order is for", async () => {
    const { result } = await opened({ name: "Cover", rows: [["PO Number", "44817"], ["Job", "Kellogg unit 3"]] }, HVAC);
    expect(result.header.po?.value).toBe("44817");
    expect(result.header.job?.value).toBe("Kellogg unit 3");
    expect(linesOf(result)).toEqual(["2 PKD-C230A", "3 PKD-TRCFD405"]);
  });
});

describe("goods on a tab that is hardly the order", () => {
  it.each(["Notes", "Example", "Instructions", "Old order", "Price list"])("are asked about: %s", async (name) => {
    const { result } = await opened(PANEL, { name, rows: [["Ask about lead time on lighting"], ["99 QO230 for the shop"]] });
    expect(linesOf(result)).toEqual(["12 SQD-QO120", "4 SQD-QO220", "99 SQD-QO230"]);
    expect(asksOf(result)).toEqual([`This is on the tab “${name}”. Do they want it?`]);
  });

  it("are asked about when they are called an example", () => {
    for (const text of ["4 QO220\n99 QO120 is only an example on this sheet", "Example: 99 QO120", "e.g. 99 QO120", "Qty\tPart\tNote\n4\tQO220\n99\tQO120\texample"]) {
      const { lines } = runEngine({ text, receivedAt: NOW.toISOString() });
      expect(lines.at(-1)).toMatchObject({ qty: 99, issues: [{ severity: "check", message: "They call this an example. Do they want it?" }] });
    }
  });
});

describe("a workbook that came with a message", () => {
  it("stands under its own name, and its tabs under theirs", async () => {
    const mail = [
      "From: Owen Tibbets <owen@kettleridge.example>", "Subject: takeoff", "MIME-Version: 1.0", 'Content-Type: multipart/mixed; boundary="edge"', "",
      "--edge", "Content-Type: text/plain", "", "Please order what is on the list, and 6 HOM120.", "",
      "--edge", 'Content-Type: application/octet-stream; name="takeoff.xlsx"', 'Content-Disposition: attachment; filename="takeoff.xlsx"', "Content-Transfer-Encoding: base64", "",
      Buffer.from(workbook([PANEL, HVAC])).toString("base64"), "--edge--", "",
    ].join("\r\n");
    const read = await readDocument(new File([mail], "takeoff.eml"), NOW);
    if (!read.ok) throw new Error(read.title);
    expect(read.doc.text).toContain("[Attached: takeoff.xlsx]\n[Tab: Panel A]\nQty");
    const result = runEngine({ text: read.doc.text, receivedAt: NOW.toISOString() });
    expect(linesOf(result)).toEqual(["6 SQD-HOM120", "12 SQD-QO120", "4 SQD-QO220", "2 PKD-C230A", "3 PKD-TRCFD405"]);
    expect(asksOf(result)).toEqual([]);
  });
});

describe("a price file", () => {
  it("is still the first tab, and those made from the same form", async () => {
    const more = { name: "Page 2", rows: [["Qty", "Part", "Description"], ["1", "QO230", "Breaker 2P 30A"]] };
    expect(await readSheet(file(PANEL, HVAC, more))).toEqual([...PANEL.rows, [], ...more.rows]);
  });
});

describe("the takeoff of a customer, with a tab of notes", () => {
  it("gives the rows of the first tab, and asks about the goods in the notes", async () => {
    const bytes = readFileSync(path.join(process.cwd(), "tests/fixtures/files/harlem-rd-takeoff.xlsx"));
    const read = await readDocument(new File([bytes], "harlem-rd-takeoff.xlsx"), NOW);
    if (!read.ok) throw new Error(read.title);
    const result = runEngine({ text: read.doc.text, receivedAt: NOW.toISOString() });
    expect(linesOf(result)).toEqual(["24 SQD-HOM120", "4 SQD-HOM230", "6 SQD-HOM120CAFI", "3 SWR-NMB-12-2-250", "12 BUS-FRN-R-30", "99 SQD-QO120"]);
    expect(asksOf(result)).toEqual(["This is on the tab “Notes”. Do they want it?"]);
  });
});
