import { describe, expect, it } from "vitest";
import { smsLength } from "./segments";

describe("smsLength", () => {
  it("counts nothing for an empty text", () => {
    expect(smsLength("")).toEqual({ characters: 0, segments: 0, encoding: "GSM-7" });
  });

  it("fits 160 plain characters in one segment, then drops to 153 each", () => {
    expect(smsLength("a".repeat(160)).segments).toBe(1);
    expect(smsLength("a".repeat(161)).segments).toBe(2);
    expect(smsLength("a".repeat(306)).segments).toBe(2);
    expect(smsLength("a".repeat(307)).segments).toBe(3);
  });

  it("fits 70 characters once an emoji or curly quote is in the text, then 67 each", () => {
    const curly = (length: number) => `’${"a".repeat(length - 1)}`;
    expect(smsLength(curly(70))).toEqual({ characters: 70, segments: 1, encoding: "UCS-2" });
    expect(smsLength(curly(71)).segments).toBe(2);
    expect(smsLength(curly(134)).segments).toBe(2);
    expect(smsLength(curly(135)).segments).toBe(3);
  });

  it("counts an emoji as two and never splits one across segments", () => {
    expect(smsLength("👍").characters).toBe(2);
    const straddling = `${"a".repeat(66)}👍${"a".repeat(66)}`;
    expect(straddling.length).toBe(134);
    expect(smsLength(straddling).segments).toBe(3);
  });

  it("counts brackets and the euro sign twice but stays in GSM-7", () => {
    expect(smsLength("[€]")).toEqual({ characters: 6, segments: 1, encoding: "GSM-7" });
    expect(smsLength("€".repeat(80)).segments).toBe(1);
    expect(smsLength("€".repeat(81)).segments).toBe(2);
  });

  it("keeps ñ and é cheap, but not á, í, ó and ú", () => {
    expect(smsLength("mañana, té").encoding).toBe("GSM-7");
    expect(smsLength("inspección").encoding).toBe("UCS-2");
  });
});
