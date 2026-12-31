import { describe, expect, it } from "vitest";
import { linesOf, read, remarksOf } from "./engine-lines";

/** Rows that open with a label or a title. What stands behind it may be the order itself. */

const GOODS = "\n\n4 QO120\n2 QO230";
const ONLY_THE_GOODS = ["4 QO120", "2 QO230"];

describe("the title of a paper", () => {
  const TITLES = ["Request for quotation", "REQUEST FOR QUOTATION", "Request for pricing", "Quote request", "RFQ", "Quotation", "Purchase requisition", "Material request", "Parts list", "Stock order", "Inquiry", "Invitation to bid"];
  const NUMBERS = ["RFQ no. 26-0418", "RFQ 26-1180", "RFQ26-0418", "RFQ-2026-118", "Ref 26-1180", "Reference 100-250", "No. 26-0418", "# 88213", "Control no. 12", "Job 4418", "26-0418"];
  it.each(TITLES)("is no line, whatever number stands behind it: %s", (title) => {
    for (const number of NUMBERS) {
      for (const gap of ["    ", " ", " - "]) {
        for (const front of ["", "Larkmoor Mechanical    "]) {
          const text = `${front}${title}${gap}${number}${GOODS}`;
          expect({ text, lines: linesOf(text) }).toEqual({ text, lines: ONLY_THE_GOODS });
        }
      }
    }
  });

  it("does not take the goods along that stand behind it", () => {
    expect(linesOf("Price request ref 26-1180: 4 QO120, 2 QO230")).toEqual(ONLY_THE_GOODS);
    expect(linesOf("Material list 12-2 mc cable 250 ft")).toEqual(["1 MC-12-2-250"]);
    expect(linesOf("Purchase order #4471 6 QO120")).toEqual(["6 QO120"]);
    expect(linesOf("RFQ no. 5 pipe dope 2 pints")).toEqual(["2 25431"]);
  });

  it("is told from prices asked for at several counts", () => {
    expect(linesOf("Quote 25/50/100 QO120")).toEqual(["25 QO120"]);
    expect(read("Quote 100, 250 and 500 of RAC-2123").lines[0].issues.map(({ message }) => message)).toEqual(["They ask for prices at 100, 250 and 500. Which count do they want?"]);
  });
});

describe("goods behind a label", () => {
  const LABELS = ["Quote", "RFQ", "Bid", "Needed", "Required", "Quote request", "Quote for", "Need by Friday", "Notes", "Delivery", "Parts needed", "Items"];
  const ASKED: [string, string][] = [
    ["4 QO120", "4 QO120"],
    ["QO120 x 6", "6 QO120"],
    ["TH6220U2000 (2)", "2 TH6220U2000"],
    ["14/2 romex, 2 rolls", "2 NMB-14-2-250"],
    ["2 pints pipe dope", "2 25431"],
    ["wire nuts red 4 boxes", "4 30-076"],
  ];
  it.each(LABELS)("are read, with the count in front or behind: %s", (label) => {
    for (const [goods, line] of ASKED) {
      const text = `${label}: ${goods}\n1 HOM120`;
      expect({ text, lines: linesOf(text) }).toEqual({ text, lines: [line, "1 HOM120"] });
    }
  });

  it("are read from the cells of a table too", () => {
    expect(linesOf("Material:\tTH6220U2000 qty 2\n3 QO230")).toEqual(["2 TH6220U2000", "3 QO230"]);
    expect(linesOf("Quote:\tQO120 x 6\n3 QO230")).toEqual(["6 QO120", "3 QO230"]);
  });

  it("end the name of a job", () => {
    const { header, lines } = read("Job: Miller Dental QO120 x 6");
    expect(header.job?.value).toBe("Miller Dental");
    expect(lines.map(({ qty, match }) => [qty, match?.skuId])).toEqual([[6, "SQD-QO120"]]);
  });

  it("are told to a person where the label speaks of something else", () => {
    expect(linesOf("Project: 3 contactors 2 pole 30a 24v\n1 HOM120")).toEqual(["1 HOM120"]);
    expect(remarksOf("Project: 3 contactors 2 pole 30a 24v\n1 HOM120")).toEqual(["goods: 3 contactors 2 pole 30a 24v"]);
    expect(remarksOf("Re: QO120 x 6\n1 HOM120")).toEqual(["goods: QO120 x 6"]);
  });

  it("are not told twice", () => {
    expect(remarksOf("Re: QO120 x 6\n6 QO120")).toEqual([]);
  });
});

describe("a label without goods", () => {
  const LABELS = ["Quote", "RFQ", "Needed", "Required by", "Quote due", "Delivery", "Notes", "Job", "Attn", "Ship to", "Terms", "Location"];
  const SAID = ["Friday", "1/15/27", "ASAP", "2 PM", "4471", "Miller Dental panel upgrade", "200 amp service upgrade", "Dock 4", "RTU 3", "Net 30", "2 copies of the invoice", "Building 4, 2nd floor", "by 10 AM Thursday", "Suite 200", "lift gate required", "1 of 3"];
  it.each(LABELS)("makes no line: %s", (label) => {
    for (const said of SAID) {
      const text = `${label}: ${said}\n4 QO120\n2 QO230`;
      expect({ text, lines: linesOf(text) }).toEqual({ text, lines: ONLY_THE_GOODS });
    }
  });

  it("keeps an address an address", () => {
    const { header, lines } = read("Delivery: 2230 Panel Rd, Rockford IL 61101\n4 QO120");
    expect(header.shipTo?.value).toBe("2230 Panel Rd, Rockford IL 61101");
    expect(lines).toHaveLength(1);
  });
});
