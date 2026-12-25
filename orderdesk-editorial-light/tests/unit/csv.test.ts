import { describe, expect, it } from "vitest";
import { parseCsv, parseCsvRows, sniffDelimiter, toCsv } from "@/lib/csv";

const cols = [
  { header: "Part", value: (r: { part: string; note: string; price: number }) => r.part },
  { header: "Note", value: (r: { note: string }) => r.note },
  { header: "Price", value: (r: { price: number }) => r.price },
];

describe("CSV", () => {
  it("survives inch marks, commas and line breaks both ways", () => {
    const row = { part: 'EMT 3/4" x 10\'', note: "Red, white\nand blue", price: 4.1 };
    const csv = toCsv([row], cols);
    expect(csv).toBe('Part,Note,Price\r\n"EMT 3/4"" x 10\'","Red, white\nand blue",4.1\r\n');
    expect(parseCsv(csv)[1]).toEqual([row.part, row.note, "4.1"]);
  });

  it("keeps a stranger's text from running as a formula, and leaves numbers alone", () => {
    const csv = toCsv([{ part: "=HYPERLINK(1)", note: "-12.50", price: -3 }], cols);
    expect(csv.split("\r\n")[1]).toBe("'=HYPERLINK(1),-12.50,-3");
    expect(toCsv([{ part: "@SUM", note: "-20x25", price: 1 }], cols)).toContain("'@SUM,'-20x25,1");
  });

  it("works out the delimiter and copes with a BOM and blank lines", () => {
    expect(sniffDelimiter("a\tb\tc\n1\t2,5\t3")).toBe("\t");
    expect(sniffDelimiter("a;b\n1,5;2")).toBe(";");
    expect(parseCsv("\uFEFFa,b\r\n\r\n1,2\r\n")).toEqual([["a", "b"], ["1", "2"]]);
  });

  it("is not fooled by a title above the table or commas inside quotes", () => {
    expect(sniffDelimiter("Spring price file\nPart|Cost\nA|1\nB|2")).toBe("|");
    expect(sniffDelimiter('part;what\nA;"one, two, three"\nB;"four, five, six"')).toBe(";");
  });

  it("counts rows the way a spreadsheet does, blank ones included", () => {
    expect(parseCsvRows("part,cost\r\n\r\nA,1\r\n,\r\nB,2").map((r) => r.row)).toEqual([1, 3, 5]);
    expect(parseCsvRows("a,b\r1,2\r").map((r) => r.row)).toEqual([1, 2]);
  });
});
