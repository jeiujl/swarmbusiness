import { describe, expect, it } from "vitest";
import { toCsv } from "./csv";

const column = [{ header: "Value", value: (row: string | number | null) => row }];
const only = (value: string | number | null) => toCsv([value], column).split("\r\n")[1];

describe("toCsv", () => {
  it("writes a header and one line per row", () => {
    const rows = [
      { item: "Plywood", qty: 12 },
      { item: "Joist hanger", qty: 40 },
    ];
    expect(
      toCsv(rows, [
        { header: "Item", value: (row) => row.item },
        { header: "Quantity", value: (row) => row.qty },
      ]),
    ).toBe("Item,Quantity\r\nPlywood,12\r\nJoist hanger,40\r\n");
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(only('2x4, 8" stud')).toBe('"2x4, 8"" stud"');
    expect(toCsv(["two\nlines"], column)).toBe('Value\r\n"two\nlines"\r\n');
  });

  it("stops outside text from running as a formula", () => {
    expect(only('=HYPERLINK("http://evil.example")')).toBe(
      '"\'=HYPERLINK(""http://evil.example"")"',
    );
    expect(only("@SUM(A1)")).toBe("'@SUM(A1)");
    expect(only("-1+cmd|' /C calc'!A0")).toBe("'-1+cmd|' /C calc'!A0");
  });

  it("leaves negative amounts and phone numbers alone", () => {
    expect(only(-12.5)).toBe("-12.5");
    expect(only("-12.50")).toBe("-12.50");
    expect(only("+1 (416) 555 0134")).toBe("+1 (416) 555 0134");
  });

  it("leaves missing values empty", () => {
    expect(only(null)).toBe("");
    expect(only(Number.NaN)).toBe("");
  });
});
