import { describe, expect, it } from "vitest";
import { parsePersonalization, personalizedSearch } from "./personalization";

const nothing = { company: null, desk: null, jobs: null, minutes: null, salary: null };

describe("parsePersonalization", () => {
  it("reads a full link", () => {
    expect(
      parsePersonalization("?for=Harbour+Supply&desk=documents&jobs=900&minutes=24&salary=54000"),
    ).toEqual({
      company: "Harbour Supply",
      desk: "documents",
      jobs: 900,
      minutes: 24,
      salary: 54_000,
    });
  });

  it("keeps names with accents, apostrophes and ampersands", () => {
    expect(parsePersonalization("?for=O%E2%80%99Neil+%26+Fr%C3%A8res").company).toBe(
      "O’Neil & Frères",
    );
  });

  it("drops anything that is not a plausible company name", () => {
    for (const value of ["<b>x</b>", "a".repeat(41), "https://evil.example", "", "   ", "{{x}}"]) {
      expect(parsePersonalization(`?for=${encodeURIComponent(value)}`).company).toBeNull();
    }
  });

  it("ignores desks and figures that make no sense", () => {
    expect(parsePersonalization("?desk=toString&jobs=-4&minutes=1e3&salary=9999999")).toEqual(
      nothing,
    );
    expect(parsePersonalization("?jobs=1.5&minutes=0")).toEqual(nothing);
    expect(parsePersonalization("")).toEqual(nothing);
  });
});

describe("personalizedSearch", () => {
  it("makes a link that reads back the same", () => {
    const values = {
      company: "Harbour & Co.",
      desk: "leads" as const,
      jobs: 640,
      minutes: 18,
      salary: 58_000,
    };
    expect(parsePersonalization(personalizedSearch(values))).toEqual(values);
  });

  it("leaves out what is not set", () => {
    expect(personalizedSearch({ desk: "leads" })).toBe("?desk=leads");
    expect(personalizedSearch({})).toBe("");
  });
});
