import { describe, expect, it } from "vitest";
import { clamp, parseMoney, parseWhole, stepFrom } from "@/components/ui/number-text";

describe("parseMoney", () => {
  it.each([
    ["4800", 4_800_00],
    ["$4,800", 4_800_00],
    ["$ 4,800.50", 4_800_50],
    ["  4800.5 ", 4_800_50],
    [".99", 99],
    ["$0", 0],
    ["4.8k", 4_800_00],
    ["1.2 M", 1_200_000_00],
    ["250 USD", 250_00],
    ["19.999", 20_00],
    ["-5", -5_00],
  ])("reads %j", (text, cents) => {
    expect(parseMoney(text)).toBe(cents);
  });

  it.each(["", " ", "$", "-", ".", "lots", "1e5", "4,80", "1.2.3", "12 EUR", "--5", "5k5"])("turns down %j", (text) => {
    expect(parseMoney(text)).toBeNull();
  });
});

describe("parseWhole", () => {
  it.each([
    ["14", 14],
    ["14 days", 14],
    ["25%", 25],
    ["1,000", 1_000],
    ["14.0", 14],
    ["-3", -3],
  ])("reads %j", (text, value) => {
    expect(parseWhole(text)).toBe(value);
  });

  it.each(["", "days", "3.5", "1,00", "14 days or so"])("turns down %j", (text) => {
    expect(parseWhole(text)).toBeNull();
  });
});

describe("stepFrom", () => {
  it("lands on the next round amount, not on a full step further", () => {
    expect(stepFrom(4_950_00, 100_00, 1)).toBe(5_000_00);
    expect(stepFrom(4_950_00, 100_00, -1)).toBe(4_900_00);
  });

  it("moves a full step from a round amount", () => {
    expect(stepFrom(5_000_00, 100_00, 1)).toBe(5_100_00);
    expect(stepFrom(5_000_00, 100_00, -1)).toBe(4_900_00);
  });
});

it("clamp keeps a value inside its range", () => {
  const range = { min: 1, max: 90 };
  expect([clamp(0, range), clamp(14, range), clamp(500, range)]).toEqual([1, 14, 90]);
});
