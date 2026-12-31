import { describe, expect, it } from "vitest";
import { parseCsv } from "@/lib/csv";
import { acceptedNote, orderPo, poWords } from "@/lib/export/acceptance";
import { ERP_LAYOUTS, erpDate, erpFile, type ErpLayout } from "@/lib/export/erp";
import { layoutProblems, moved } from "@/lib/export/erp-edit";
import { ERP_FIELDS, ERP_FIELD_IDS } from "@/lib/export/erp-fields";
import { readable } from "@/lib/export/layouts";
import type { Quote } from "@/lib/types";
import { line, longQuote, ONE_LINE, quoteOf, SECRETS, TYPICAL } from "./export-fixtures";

const layout = (id: string) => ERP_LAYOUTS.find((l) => l.id === id)!;

/** The file as rows keyed by header. The first column wins where a header repeats. */
function rowsOf(quotes: Quote[], id: string) {
  const [header, ...rows] = parseCsv(erpFile(quotes, layout(id)).text, layout(id).delimiter);
  return rows.map((cells) =>
    Object.fromEntries(header.map((name, i) => [name, cells[i]] as const).reverse()),
  );
}

describe("ERP files", () => {
  it("write one row per line, with the order on each, for every layout", () => {
    for (const { id, freightRow, columns } of ERP_LAYOUTS) {
      const quotes = [TYPICAL, ONE_LINE];
      const rows = rowsOf(quotes, id);
      // ONE_LINE is under the free freight limit, TYPICAL is over it.
      expect(rows, id).toHaveLength(TYPICAL.lines.length + ONE_LINE.lines.length + (freightRow ? 1 : 0));
      for (const cells of parseCsv(erpFile(quotes, layout(id)).text)) {
        expect(cells, id).toHaveLength(columns.length);
      }
      const account = columns.find((column) => column.field === "accountId")!.header;
      expect(new Set(rows.map((row) => row[account]))).toEqual(new Set(["C-1042"]));
    }
  });

  it("add up to the subtotal of the quote, plus freight where it is a row", () => {
    const quote = quoteOf(longQuote(9).lines);
    for (const { id, columns, freightRow, decimals } of ERP_LAYOUTS) {
      const header = (field: string) => columns.find((column) => column.field === field)!.header;
      const total = rowsOf([quote], id).reduce(
        (sum, row) => sum + Number(row[header("quantity")]) * Number(row[header("unitPrice")]),
        0,
      );
      const { subtotal, freight } = quote.totals;
      expect(freight).toBeGreaterThan(0);
      expect(total, id).toBeCloseTo(subtotal + (freightRow ? freight : 0), 6);
      expect(rowsOf([quote], id)[0][header("unitPrice")]).toBe((8.28).toFixed(decimals));
    }
  });

  it("use each system's own column names", () => {
    const [prophet] = rowsOf([TYPICAL], "prophet-21");
    expect(prophet).toMatchObject({
      "Customer ID": "C-1042",
      "PO No": "4471",
      "Order Date": "01/12/2027",
      "Requested Date": "01/14/2027",
      "Item ID": "SQD-QO120",
      "Unit Quantity": "12",
      "Unit of Measure": "EA",
      "Unit Price": "8.2800",
      "Line No": "1",
    });
    const [sxe] = rowsOf([TYPICAL], "sxe");
    expect(sxe).toMatchObject({
      "Customer #": "C-1042",
      Warehouse: "RFD",
      "Customer PO": "4471",
      "Requested Ship Date": "01/14/27",
      Product: "SQD-QO120",
      Quantity: "12",
      Unit: "EA",
      Price: "8.28",
    });
    const [netsuite] = rowsOf([TYPICAL], "netsuite");
    expect(netsuite).toMatchObject({
      "External ID": "Q-10432",
      Date: "1/12/2027",
      "PO #": "4471",
      Item: "SQD-QO120",
      Rate: "8.28",
      Amount: "99.36",
      "Shipping Cost": "0.00",
    });
    const [eclipse] = rowsOf([TYPICAL], "eclipse");
    expect(eclipse).toMatchObject({ "Ship Branch": "RFD", "Product ID": "SQD-QO120", UOM: "EA", "Unit Price": "8.280" });
  });

  it("put freight in as a charge item", () => {
    const freight = rowsOf([ONE_LINE], "generic").at(-1);
    expect(freight).toMatchObject({
      Quote: "Q-10432",
      Line: "2",
      "Item ID": "FREIGHT",
      Description: "Freight, our truck",
      Quantity: "1",
      Unit: "EA",
      "Unit price": "35.00",
      Extended: "35.00",
    });
  });

  it("carry account notices as a hold", () => {
    for (const { id, columns } of ERP_LAYOUTS) {
      const hold = columns.find((column) => column.field === "hold")!.header;
      const reason = columns.find((column) => column.field === "holdReason")!.header;
      const [held] = rowsOf([TYPICAL], id);
      expect(held[hold], id).toBe("Y");
      expect(held[reason], id).toContain(SECRETS.notice);
      const [clear] = rowsOf([ONE_LINE], id);
      expect(clear[hold], id).toBe("N");
    }
  });

  it("go out under the PO given on acceptance, not the one in the request", () => {
    const accepted = { kind: "won" as const, at: "2027-01-13T09:00:00.000Z", by: "Renee Kowalczyk", note: acceptedNote(" DM-7781 ") };
    const won = quoteOf([line(1)], { po: "4471", events: [accepted] });
    expect(orderPo(won)).toBe("DM-7781");
    expect(rowsOf([won], "generic")[0]["Customer PO"]).toBe("DM-7781");
    // Accepted without a new one: the one they wrote in the request stands.
    const plain = { ...won, events: [{ ...accepted, note: undefined }] };
    expect(orderPo(plain)).toBe("4471");
    expect(acceptedNote("  ")).toBeUndefined();
  });

  it("keep a PO number that starts with the letters PO as the customer wrote it", () => {
    const wonOn = (po: string) =>
      orderPo(quoteOf([line(1)], { events: [{ kind: "won", at: "2027-01-13T09:00:00.000Z", by: "Renee Kowalczyk", note: acceptedNote(po) }] }));
    expect(["PO-44817", "PO44817", "P.O. 17", "POOL-3", "7731"].map(wonOn)).toEqual(["PO-44817", "PO44817", "P.O. 17", "POOL-3", "7731"]);
    // Typed with the word in front, it is still only a word.
    expect(wonOn("PO 7731")).toBe("7731");
    expect(["PO-44817", "POOL-3", "7731"].map(poWords)).toEqual(["PO-44817", "PO POOL-3", "PO 7731"]);
  });

  it("survive inch marks, commas, line breaks and accents", () => {
    const description = 'STRAP 1/2" EMT, 2-HOLE,\nZINC 3½" × 90°';
    const quote = quoteOf([line(1, { description })], { job: "Peña, Phase 2" });
    const [row] = rowsOf([quote], "generic");
    expect(row.Description).toBe('STRAP 1/2" EMT, 2-HOLE, ZINC 3-1/2" x 90 deg');
    expect(row.Job).toBe("Pena, Phase 2");
    expect(erpFile([quote]).text).toMatch(/^[\x20-\x7e\r\n]*$/);
  });

  it("do not hand a spreadsheet a formula", () => {
    const quote = quoteOf([line(1, { description: "=HYPERLINK(\"http://x.example\")", mpn: "@SUM(A1)" })], {
      job: "+1+1",
      contact: "-2+3",
    });
    const [row] = rowsOf([quote], "generic");
    expect(row.Description).toBe("'=HYPERLINK(\"http://x.example\")");
    expect(row["Part number"]).toBe("'@SUM(A1)");
    expect(row.Job).toBe("'+1+1");
    expect(row.Contact).toBe("'-2+3");
  });

  it("follow the settings of a layout someone made", () => {
    const mine: ErpLayout = {
      ...layout("generic"),
      id: "mine",
      label: "Our import",
      delimiter: "\t",
      header: false,
      dates: "YYYYMMDD",
      decimals: 3,
      freightRow: false,
      columns: [
        { header: "WH", field: "fixed", fixed: "01" },
        { header: "DT", field: "orderDate" },
        { header: "SKU", field: "itemId" },
        { header: "PR", field: "unitPrice" },
      ],
    };
    const file = erpFile([ONE_LINE], mine);
    expect(file.text).toBe("01\t20270112\tSQD-QO120\t8.280\r\n");
    expect(file.filename).toBe("Q-10432 for Our import.txt");
  });

  it("are named after what is in them", () => {
    expect(erpFile([ONE_LINE], layout("sxe")).filename).toBe("Q-10432 for Infor CloudSuite SX.e.csv");
    const several = [{ ...ONE_LINE, id: "Q-10440" }, { ...ONE_LINE, id: "Q-9999" }, ONE_LINE];
    expect(erpFile(several).filename).toBe("Q-9999 to Q-10440, 3 quotes for Generic CSV.csv");
  });
});

describe("layouts", () => {
  it("write dates the way each format says", () => {
    const day = "2027-03-04";
    expect(erpDate(day, "MM/DD/YYYY")).toBe("03/04/2027");
    expect(erpDate(day, "M/D/YYYY")).toBe("3/4/2027");
    expect(erpDate(day, "MM/DD/YY")).toBe("03/04/27");
    expect(erpDate(day, "YYYY-MM-DD")).toBe("2027-03-04");
    expect(erpDate(day, "YYYYMMDD")).toBe("20270304");
  });

  it("have something to say in every field, for a line and for freight", () => {
    for (const id of ERP_FIELD_IDS) {
      const { read, label } = ERP_FIELDS[id];
      expect(label.length).toBeGreaterThan(1);
      expect(() => [read({ quote: TYPICAL, line: TYPICAL.lines[5] }), read({ quote: TYPICAL, line: null })]).not.toThrow();
    }
  });

  it("from storage are used only when they still make sense", () => {
    expect(ERP_LAYOUTS.every(readable)).toBe(true);
    const good = ERP_LAYOUTS[0];
    for (const bad of [
      null,
      "text",
      {},
      { ...good, delimiter: "#" },
      { ...good, dates: "D MMMM" },
      { ...good, columns: [{ header: "A", field: "nothingLikeThis" }] },
    ]) {
      expect(readable(bad)).toBe(false);
    }
  });
});

describe("changing a layout", () => {
  it("moves a column up, down, or not at all", () => {
    expect(moved(["a", "b", "c", "d"], 3, 0)).toEqual(["d", "a", "b", "c"]);
    expect(moved(["a", "b", "c", "d"], 0, 2)).toEqual(["b", "c", "a", "d"]);
    expect(moved(["a", "b"], 1, 1)).toEqual(["a", "b"]);
  });

  it("finds nothing to settle in the layouts OrderDesk comes with", () => {
    for (const each of ERP_LAYOUTS) expect(layoutProblems(each), each.id).toEqual([]);
  });

  it("says what an import would trip over", () => {
    const { columns } = layout("prophet-21");
    const without = (...fields: string[]) => ({ header: true, columns: columns.filter(({ field }) => !fields.includes(field)) });
    expect(layoutProblems(without("hold", "holdReason"))).toEqual([expect.stringContaining("on hold are not marked")]);
    expect(layoutProblems(without("quantity", "itemId"))).toHaveLength(2);
    expect(layoutProblems(without("revision"))).toEqual([expect.stringContaining("Add the revision")]);
    expect(layoutProblems({ header: true, columns: [] })).toEqual([expect.stringContaining("no columns")]);

    const named = columns.map((column, i) => ({ ...column, header: i === 1 ? " " : i === 2 ? "PO No" : column.header }));
    expect(layoutProblems({ header: true, columns: named })).toEqual([
      "Column 2 has no name.",
      'More than one column is called "PO No".',
    ]);
    // Names do not matter in a file without a header row.
    expect(layoutProblems({ header: false, columns: named })).toEqual([]);
  });
});
