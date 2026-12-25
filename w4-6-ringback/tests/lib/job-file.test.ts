import { describe, expect, it } from "vitest";
import { callsMade, fileOf, lostBecause, quoteTotal, type JobFiles } from "@/lib/job-file";

const at = "2026-12-24T19:42:00";

describe("a job’s file", () => {
  it("is blank until somebody works on the job", () => {
    const blank = { log: [], quote: null, lostReason: null, callAt: null };
    expect(fileOf({}, "NL-4130")).toEqual(blank);
    // Job numbers come out of links.
    for (const id of ["constructor", "__proto__", "toString"])
      expect(fileOf({}, id)).toEqual(blank);
  });

  it("fills in what was never touched, and stays the same object while nothing changes", () => {
    const files: JobFiles = { "NL-4130": { callAt: at } };
    expect(fileOf(files, "NL-4130")).toEqual({
      log: [],
      quote: null,
      lostReason: null,
      callAt: at,
    });
    expect(fileOf(files, "NL-4130")).toBe(fileOf({ ...files }, "NL-4130"));
  });

  it("knows how often the customer was rung", () => {
    const log = [
      { at, kind: "call", text: "Called Marek, no answer." },
      { at, kind: "note", text: "Note changed." },
      { at, kind: "call", text: "Called Marek, left a voicemail." },
    ] as const;
    expect(callsMade({ log: [...log] })).toBe(2);
  });
});

describe("a quote", () => {
  const line = (amount: number) => ({ label: "Line", amount });
  it("comes to the sum of its lines, discounts included", () => {
    expect(quoteTotal({ lines: [line(1850), line(140), line(-90)] })).toBe(1900);
    expect(quoteTotal({ lines: [] })).toBe(0);
    expect(quoteTotal({ lines: [line(100), line(-250)] })).toBe(0);
  });
});

describe("why a job was lost", () => {
  it("only counts while it is", () => {
    const files: JobFiles = { "NL-4130": { lostReason: "too_far" } };
    expect(lostBecause({ id: "NL-4130", status: "lost" }, files)).toBe("too_far");
    expect(lostBecause({ id: "NL-4130", status: "booked" }, files)).toBeNull();
    expect(lostBecause({ id: "NL-4129", status: "lost" }, files)).toBeNull();
  });
});
