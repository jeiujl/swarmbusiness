import { describe, expect, it } from "vitest";
import { asRead, sameName } from "@/lib/names";

/** Every one of these looks like "Dale Brandt" on a screen, or nearly. */
const TAKEN_FOR_DALE: [string, string][] = [
  ["a Cyrillic a", "D\u0430le Brandt"],
  ["a Cyrillic e and d", "\u0501al\u0435 Bran\u0501t"],
  ["Greek capitals", "Dale \u0392randt"],
  ["a Greek alpha", "D\u03b1le Brandt"],
  ["the alpha of a phonetic alphabet", "D\u0251le Brandt"],
  ["a Cyrillic l", "Da\u04cfe Brandt"],
  ["an Armenian n", "Dale Bra\u0578dt"],
  ["wide letters", "\uff24ale Brandt"],
  ["letters out of a formula", "\u{1d403}ale Brandt"],
  ["a joiner nobody sees", "Dale\u200d Brandt"],
  ["a space without width", "Da\u200ble Brandt"],
  ["a soft hyphen", "Da\u00adle Brandt"],
  ["a mark for the direction", "\u200eDale Brandt\u202c"],
  ["a filler without a shape", "Dale\u3164Brandt"],
  ["a mark on a letter", "Dale Br\u00e1ndt"],
  ["a mark of its own", "Dale Bra\u0301ndt"],
  ["a space that does not break", "Dale\u00a0Brandt"],
  ["more spaces", "  dale   BRANDT "],
  ["a dot behind it", "Dale Brandt."],
  ["a capital i for the l", "DaIe Brandt"],
  ["a one for the l", "Da1e Brandt"],
  ["a stroke for the l", "Da|e Brandt"],
];

describe("one name for two", () => {
  it.each(TAKEN_FOR_DALE)("is seen through %s", (_, name) => {
    expect(name).not.toBe("Dale Brandt");
    expect(sameName(name, "Dale Brandt")).toBe(true);
    expect(sameName("DALE BRANDT", name)).toBe(true);
  });

  it.each([
    ["Dale Brandt", "Dale Brand"],
    ["Dale Brandt", "Dana Brandt"],
    ["Neil Ortiz", "Nell Ortiz"],
    ["NEIL ORTIZ", "NELL ORTIZ"],
    ["Ana Ruiz", "Ann Ruiz"],
    ["Tomas Reyes", "Tomas Reyes Jr."],
    ["Harlan Mechanical", "Harlan Mechanical Supply"],
    ["Иван Петров", "Иван Петрова"],
    ["Дмитрий Орлов", "Дмитрий Козлов"],
    ["李伟", "李强"],
  ])("is not what %s and %s are", (one, other) => {
    expect(sameName(one, other)).toBe(false);
    expect(sameName(other, one)).toBe(false);
  });

  it.each(["Isaac Ilić", "O'Brien & Sons", "Иван Петров", "李伟", "Åsa Öberg", "3M Company"])("is what %s has with itself, in capitals too", (name) => {
    expect(sameName(name, name)).toBe(true);
    expect(sameName(name, name.toUpperCase())).toBe(true);
  });
});

describe("a part number, the way it reads", () => {
  it.each([
    ["R410\u0410", "R410A"],
    ["\u0422\u041d4110", "TH4110"],
    ["\u0442\u043d4110", "TH4110"],
    ["Q\u041e120", "QO120"],
    ["qo\u200b120", "QO120"],
    ["\uff11\uff12\uff10", "120"],
    ["1/2", "1/2"],
  ])("is %s as %s", (written, read) => {
    expect(asRead(written)).toBe(read);
  });

  it("keeps an i, an l and a one apart, because in a number they are", () => {
    expect(new Set(["AI1", "AL1", "A11"].map(asRead)).size).toBe(3);
  });
});
