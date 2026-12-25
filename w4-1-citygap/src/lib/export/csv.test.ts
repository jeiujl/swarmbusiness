import Papa from "papaparse";
import { describe, expect, it } from "vitest";
import { BYTE_ORDER_MARK, decimals, percentPoints, toCsv, whole, type CsvColumn } from "./csv";

interface Row {
  name: string | null;
  amount: number | null;
}

const COLUMNS: CsvColumn<Row>[] = [
  { header: "Name", value: (row) => row.name },
  { header: "Amount (CAD)", value: (row) => row.amount },
];

/** The file without its byte-order mark, one entry per physical line. */
function lines(rows: Row[], columns = COLUMNS): string[] {
  return toCsv(columns, rows).slice(BYTE_ORDER_MARK.length).split("\r\n");
}

describe("toCsv", () => {
  it("starts with a byte-order mark and ends every line with CRLF", () => {
    const csv = toCsv(COLUMNS, [{ name: "Kiosk", amount: 12 }]);
    expect(csv).toBe("\uFEFFName,Amount (CAD)\r\nKiosk,12\r\n");
  });

  it("still writes the header when there are no rows", () => {
    expect(toCsv(COLUMNS, [])).toBe("\uFEFFName,Amount (CAD)\r\n");
  });

  it("quotes commas, quotes, line breaks and outer spaces, and nothing else", () => {
    const [, ...cells] = lines([
      { name: "Corner, north side", amount: 1 },
      { name: 'The "Annex"', amount: 2 },
      { name: "two\nlines", amount: 3 },
      { name: " padded ", amount: 4 },
      { name: "plain text", amount: 5 },
    ]);
    expect(cells.slice(0, 5)).toEqual([
      '"Corner, north side",1',
      '"The ""Annex""",2',
      '"two\nlines",3',
      '" padded ",4',
      "plain text,5",
    ]);
  });

  it("leaves a cell empty for missing and impossible numbers", () => {
    expect(lines([{ name: null, amount: Infinity }])[1]).toBe(",");
    expect(lines([{ name: "x", amount: Number.NaN }])[1]).toBe("x,");
  });

  it("writes yes and no for booleans", () => {
    const columns = [{ header: "Open", value: (row: Row) => row.amount === 1 }];
    expect(toCsv(columns, [{ name: "", amount: 1 }])).toContain("Yes");
    expect(toCsv(columns, [{ name: "", amount: 0 }])).toContain("No");
  });

  it.each(["=1+1", "+cmd", "-cmd|' /C calc'!A0", "@SUM(A1)", "\t=1+1", "\r=1+1", "  =1+1"])(
    "stops a spreadsheet from running %j as a formula",
    (attack) => {
      const written = Papa.parse<string[]>(
        toCsv(COLUMNS, [{ name: attack, amount: 0 }]).slice(BYTE_ORDER_MARK.length),
      ).data[1][0];
      expect(written).toBe(`'${attack}`);
    },
  );

  it("leaves negative numbers alone, as numbers and as text", () => {
    expect(lines([{ name: "-12.5", amount: -407_000 }])[1]).toBe("-12.5,-407000");
    expect(lines([{ name: "+3", amount: -0.18 }])[1]).toBe("+3,-0.18");
  });

  it("survives a round trip through a parser", () => {
    const rows = [
      { name: 'Café "Zoë", Unit 4', amount: 1234.5 },
      { name: "Line one\r\nline two", amount: -7 },
      { name: "東京 grocery", amount: 0 },
    ];
    const parsed = Papa.parse<Record<string, string>>(toCsv(COLUMNS, rows), {
      header: true,
      skipEmptyLines: true,
    });
    expect(parsed.errors).toEqual([]);
    expect(parsed.data).toEqual(
      rows.map((row) => ({ Name: row.name, "Amount (CAD)": String(row.amount) })),
    );
  });
});

describe("number helpers", () => {
  it("rounds without leaving floating point noise or a negative zero", () => {
    expect(whole(1234.56)).toBe(1235);
    expect(Object.is(whole(-0.2), 0)).toBe(true);
    expect(decimals(0.1 + 0.2, 2)).toBe(0.3);
    expect(Object.is(decimals(-0.001, 1), 0)).toBe(true);
  });

  it("turns a share into percentage points", () => {
    expect(percentPoints(0.0503)).toBe(5);
    expect(percentPoints(-0.0619)).toBe(-6.2);
  });

  it("keeps values that do not exist blank", () => {
    for (const helper of [whole, percentPoints, (value: number | null) => decimals(value, 1)]) {
      expect(helper(null)).toBeNull();
      expect(helper(Infinity)).toBeNull();
    }
  });
});
