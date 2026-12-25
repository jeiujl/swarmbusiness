import { describe, expect, it } from "vitest";
import { csvFileName } from "./file-name";

describe("csvFileName", () => {
  it("names the city, the contents and the day", () => {
    expect(csvFileName("leaderboard", "Toronto", new Date(2026, 2, 4, 9))).toBe(
      "citygap-toronto-leaderboard-2026-03-04.csv",
    );
  });

  it("uses the local day late in the evening", () => {
    expect(csvFileName("leaderboard", "Toronto", new Date(2026, 11, 31, 23, 59))).toContain(
      "2026-12-31",
    );
  });

  it("copes with accents, punctuation and a city without Latin letters", () => {
    const day = new Date(2026, 0, 9);
    expect(csvFileName("neighborhood gaps", "Trois-Rivières (QC)", day)).toBe(
      "citygap-trois-rivieres-qc-neighborhood-gaps-2026-01-09.csv",
    );
    expect(csvFileName("leaderboard", "東京", day)).toBe("citygap-leaderboard-2026-01-09.csv");
  });
});
