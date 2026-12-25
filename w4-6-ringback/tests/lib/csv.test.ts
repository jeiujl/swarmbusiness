import { describe, expect, it } from "vitest";
import { exportFileName, toCsv } from "@/lib/csv";

const body = (rows: Parameters<typeof toCsv>[0]) => toCsv(rows).slice(1);

describe("toCsv", () => {
  it("starts with a byte order mark so Excel keeps bullets and accents", () => {
    expect(toCsv([["416-•••-••27"]]).charCodeAt(0)).toBe(0xfeff);
  });

  it("quotes commas, quotes and line breaks", () => {
    expect(body([["Kitchen sink, left side", 'He said "tonight"', "two\nlines", "plain"]])).toBe(
      '"Kitchen sink, left side","He said ""tonight""","two\nlines",plain\r\n',
    );
  });

  it("leaves missing values empty and never writes NaN", () => {
    expect(body([[null, 0, Number.NaN, 285]])).toBe(",0,,285\r\n");
  });

  it("defuses text a spreadsheet would run as a formula", () => {
    expect(body([["=HYPERLINK(1)", "+1", "-2", "@cmd", " \t=1"]])).toBe(
      "'=HYPERLINK(1),'+1,'-2,'@cmd,' \t=1\r\n",
    );
  });
});

describe("exportFileName", () => {
  it("says whose data it is and which days it covers", () => {
    expect(
      exportFileName(
        { id: "northline" },
        "call-log",
        { from: "2026-11-26", to: "2026-12-25" },
        "csv",
      ),
    ).toBe("ringback-northline-call-log-2026-11-26-to-2026-12-25.csv");
  });
});
