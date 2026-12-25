import { describe, expect, it } from "vitest";
import { readNumber } from "./numbers";

const value = (text: string, decimalComma = false) => {
  const reading = readNumber(text, decimalComma);
  return reading.kind === "number" ? (reading.percent ? `${reading.value}%` : reading.value) : reading.kind;
};

describe("readNumber", () => {
  it.each([
    ["1250", 1250],
    [" 1,250 ", 1250],
    ["1,250,000", 1_250_000],
    ["1 250", 1250],
    ["1\u00a0250,50", 1250.5],
    ["1'250", 1250],
    ["$1,250.50", 1250.5],
    ["CA$ 42", 42],
    ["CAD 42.50", 42.5],
    ["42,50", 42.5],
    [".5", 0.5],
    ["1.250.000", 1_250_000],
    ["1.250,75", 1250.75],
    ["85k", 85_000],
    ["1e3", 1000],
    ["-79.4", -79.4],
    ["\u221279.4", -79.4],
    ["(120)", -120],
    ["-$5", -5],
    ["36%", "36%"],
    ["36 percent", "36%"],
    ["9,600 sq ft", 9600],
    ["$42/sq ft/year net", 42],
    ["2.6 km²", 2.6],
    ["287 days", 287],
  ])("reads %j as %j", (text, expected) => {
    expect(value(text)).toBe(expected);
  });

  it("reads a comma as the decimal sign in files separated by semicolons", () => {
    expect(value("1,250", true)).toBe(1.25);
    expect(value("43,6656", true)).toBe(43.6656);
    expect(value("1 250,5", true)).toBe(1250.5);
  });

  it.each([
    ["30-35", "range"],
    ["$30 to $35", "range"],
    ["30\u201335", "range"],
    ["$3.50 / sq ft / month", "monthly"],
    ["$2,400 monthly", "monthly"],
  ])("tells %j from a plain number", (text, expected) => {
    expect(value(text)).toBe(expected);
  });

  it.each([
    "", "abc", "NaN", "Infinity", "1e999", "12 Main St", "2024-05-01", "1,25,00", "1.2.3", "12 34", "--5", "=1+1", "0x1F", "٤٢",
  ])("does not take %j for a number", (text) => {
    expect(value(text)).toBe("text");
  });
});
