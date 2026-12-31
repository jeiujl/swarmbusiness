import { describe, expect, it } from "vitest";
import { runEngine } from "@/lib/engine";

/** What they do not want: a substitute for some or all of it, or some of what they asked for further up. */

let n = 0;
const read = (text: string) => {
  const { lines, header, remarks } = runEngine({ text, subject: `restrictions ${n++}`, receivedAt: "2027-01-12T10:30:00" });
  return {
    all: header.noSubs,
    lines: lines.map(({ qty, match, noSubs }) => `${qty} ${match?.skuId}${noSubs ? " only" : ""}`),
    remarks: remarks.map(({ topic, start, end }) => `${topic}: ${text.slice(start, end)}`),
  };
};

describe("no substitutes", () => {
  it.each(["4 QO120\n1 QO230\nno substitutions", "4 QO120\n1 QO230\nno subs please", "4 QO120, 1 QO230, no subs", "Do not substitute.\n4 QO120\n1 QO230", "4 QO120\n1 QO230\nno rush, no subs"])("for any of it: %j", (text) => {
    expect(read(text)).toEqual({ all: true, lines: ["4 SQD-QO120 only", "1 SQD-QO230 only"], remarks: [] });
  });

  it.each([
    ["4 QO120\n1 QO230, no alternates on this one", ["4 SQD-QO120", "1 SQD-QO230 only"]],
    ["4 QO120 no subs\n1 QO230", ["4 SQD-QO120 only", "1 SQD-QO230"]],
    ["4 QO120\n1 QO230\nno subs on the QO230", ["4 SQD-QO120", "1 SQD-QO230 only"]],
    ["4 QO120\n2 rolls romex 12/2\nno subs on the wire", ["4 SQD-QO120", "2 SWR-NMB-12-2-250 only"]],
    ["No subs on the QO230. Need 4 QO230 and 2 QO120", ["4 SQD-QO230 only", "2 SQD-QO120"]],
    ["4 QO120\n1 QO230\nno subs on the QO230, and make the QO120 6", ["6 SQD-QO120", "1 SQD-QO230 only"]],
    ["4 QO120\n1 QO230\n6 HOM250\nno subs on the QO230 and QO120", ["4 SQD-QO120 only", "1 SQD-QO230 only", "6 SQD-HOM250"]],
  ])("for one of them, which is not asked for again: %j", (text, lines) => {
    expect(read(text)).toEqual({ all: false, lines, remarks: [] });
  });
});

describe("a bare no to goods on the list", () => {
  it.each([
    ["4 QO120\n2 QO230\nNo 230s.", "No 230s."],
    ["4 QO120\n2 QO230\nno more 230s", "no more 230s"],
    ["4 QO120\n2 boxes red wire nuts\nno wire nuts this time", "no wire nuts this time"],
  ])("goes to a person: %j", (text, said) => {
    const { lines, remarks } = read(text);
    expect(lines).toHaveLength(2);
    expect(remarks).toEqual([`change: ${said}`]);
  });

  it.each(["4 QO120\nno arc fault please", "4 QO120\nno 230s", "4 QO120\nno wire nuts"])("is nothing to ask about when there are none: %j", (text) => {
    expect(read(text)).toEqual({ all: false, lines: ["4 SQD-QO120"], remarks: [] });
  });
});
