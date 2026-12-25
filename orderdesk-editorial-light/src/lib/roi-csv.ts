import { toCsv, UTF8_BOM } from "@/lib/csv";
import { calculate, payback, type FieldId, type RoiInputs } from "@/lib/roi";
import { FIELD_GROUPS, FIELDS, fitted } from "@/lib/roi-fields";
import type { BusinessCase } from "@/lib/roi-case";

/**
 * The model as a spreadsheet that still works: inputs at the top, formulas under
 * them. Column B recalculates when an input is changed; column C keeps the
 * figures as they were when it was saved, for programs that show formulas as text.
 */

/** Only ever written in this file. Text from anywhere else is disarmed by toCsv. */
interface Formula {
  formula: string;
}

interface Row {
  name: string;
  /** A number to type over, or a formula. */
  live: number | string | Formula;
  saved: number | string;
  unit: string;
  how: string;
}

const cell = (value: Row["live"]): string =>
  typeof value === "object"
    ? `"=${value.formula}"`
    : toCsv([value], [{ header: "", value: (v) => v }], { header: false }).trimEnd();

const UNIT: Partial<Record<FieldId, string>> = {
  minutesPerLine: "minutes",
  minutesPerRequest: "minutes",
  hourlyCost: "dollars",
  averageOrder: "dollars",
  pointsLost: "points",
};
const unitOf = (id: FieldId) => UNIT[id] ?? (FIELDS[id].after === "%" ? "percent" : "");

const cents = (value: number) => Math.round(value * 100) / 100;

export function roiCsv(inputs: RoiInputs, of: BusinessCase): string {
  const fields = FIELD_GROUPS.flatMap((group) => group.fields);
  const result = calculate(inputs);
  const paid = payback(inputs);

  // Title, date, blank, heading, then the inputs from row 5 on.
  const FIRST = 5;
  const at = (id: FieldId) => `B${FIRST + fields.indexOf(id)}`;
  const share = `B${FIRST + fields.length}`;
  const price = `B${FIRST + fields.length + 1}`;
  const line = (n: number) => `B${FIRST + fields.length + 3 + n}`;

  const inputRows: Row[] = [
    ...fields.map((id, i) => ({
      name: FIELDS[id].label,
      live: fitted(id, inputs[id]),
      saved: fitted(id, inputs[id]),
      unit: unitOf(id),
      how: `${of.assumptions[i].from}. ${of.assumptions[i].note}`,
    })),
    {
      name: "Share counted of the last two parts",
      live: inputs.cautious ? 50 : 100,
      saved: inputs.cautious ? 50 : 100,
      unit: "percent",
      how: "50 on the cautious setting, 100 without it.",
    },
    {
      name: "OrderDesk a month",
      live: inputs.monthlyPrice ?? "",
      saved: inputs.monthlyPrice ?? "",
      unit: "dollars",
      how: "Blank until there is a price.",
    },
  ];

  const working: Row[] = [
    {
      name: "Requests a year",
      live: { formula: `${at("requestsPerDay")}*${at("workingDays")}` },
      saved: cents(result.requests),
      unit: "requests",
      how: "Requests a day times working days",
    },
    {
      name: "Minutes saved on a request",
      live: { formula: `MAX(0,${at("linesPerRequest")}*${at("minutesPerLine")}-${at("minutesPerRequest")})` },
      saved: cents(result.hours.saved),
      unit: "minutes",
      how: "Lines times minutes a line by hand, less minutes with OrderDesk, never under zero",
    },
    {
      name: "Hours given back",
      live: { formula: `${line(0)}*${line(1)}/60` },
      saved: cents(result.hours.hours),
      unit: "hours",
      how: "Requests a year times minutes saved, over 60",
    },
    {
      name: "Worth of the hours",
      live: { formula: `${line(2)}*${at("hourlyCost")}` },
      saved: cents(result.hours.value),
      unit: "dollars",
      how: "Hours times the cost of an hour",
    },
    {
      name: "Orders won by answering first",
      live: { formula: `${line(0)}*${at("lostToFaster")}/100*${at("winRate")}/100` },
      saved: cents(result.first.orders),
      unit: "orders",
      how: "Requests a year times the share lost to a faster answer, times the usual win rate",
    },
    {
      name: "Margin on those orders",
      live: { formula: `${line(4)}*${at("averageOrder")}*${at("grossMargin")}/100*${share}/100` },
      saved: cents(result.first.value),
      unit: "dollars",
      how: "Orders times the average order, times gross margin, times the share counted",
    },
    {
      name: "Sales won today",
      live: { formula: `${line(0)}*${at("winRate")}/100*${at("averageOrder")}` },
      saved: cents(result.margin.sales),
      unit: "dollars",
      how: "Requests a year times win rate, times the average order",
    },
    {
      name: "Margin kept at the floor",
      live: { formula: `${line(6)}*${at("linesUnderFloor")}/100*${at("pointsLost")}/100*${share}/100` },
      saved: cents(result.margin.value),
      unit: "dollars",
      how: "Sales won today times the share under the floor, times points lost, times the share counted",
    },
    {
      name: "Worth a year",
      live: { formula: `${line(3)}+${line(5)}+${line(7)}` },
      saved: cents(result.total),
      unit: "dollars",
      how: "The three parts together. No dollar is in two of them.",
    },
    {
      name: "OrderDesk a year",
      live: { formula: `${price}*12` },
      saved: paid ? cents(paid.yearly) : "",
      unit: "dollars",
      how: "Twelve months",
    },
    {
      name: "Left over",
      live: { formula: `${line(8)}-${line(9)}` },
      saved: paid ? cents(paid.net) : "",
      unit: "dollars",
      how: "Worth a year, less OrderDesk",
    },
  ];

  const blank: Row = { name: "", live: "", saved: "", unit: "", how: "" };
  const heading = (name: string): Row => ({ name, live: "Value", saved: "When saved", unit: "Unit", how: "Where it comes from" });
  const rows: Row[] = [
    { ...blank, name: of.company ? `${of.title} for ${of.company}` : of.title },
    { ...blank, name: of.date, how: "Change a number in column B and the figures under it follow." },
    blank,
    heading("What it assumes"),
    ...inputRows,
    { ...heading("How it is worked out"), how: "In words" },
    ...working,
  ];

  const lines = rows.map(({ name, live, saved, unit, how }) =>
    [name, live, saved, unit, how].map(cell).join(","),
  );
  return `${UTF8_BOM}${lines.join("\r\n")}\r\n`;
}
