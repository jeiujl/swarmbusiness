import { describe, expect, it } from "vitest";
import { findPlaces, searchWords, type Place } from "./places";

const PLACES: Place[] = [
  { kind: "neighborhood", id: "a", label: "The Junction", detail: "Toronto and East York" },
  { kind: "neighborhood", id: "b", label: "St. James Town", detail: "Toronto and East York" },
  { kind: "neighborhood", id: "c", label: "L'Amoreaux", detail: "Scarborough" },
  { kind: "storefront", id: "d", label: "2950 Dundas St W", detail: "The Junction" },
  { kind: "storefront", id: "e", label: "295 Queen St E", detail: "Regent Park" },
  { kind: "storefront", id: "f", label: "12 Junction Rd", detail: "The Junction" },
];
const ids = (text: string, limit?: number) =>
  findPlaces(PLACES, text, limit).map((place) => place.id);

describe("searchWords", () => {
  it("ignores case, accents and punctuation, and shortens street words", () => {
    expect(searchWords("  Étienne's  STREET West ")).toEqual(["etiennes", "st", "w"]);
  });
});

describe("findPlaces", () => {
  it("finds an address written in full or in short", () => {
    expect(ids("2950 dundas street west")).toEqual(["d"]);
    expect(ids("2950 Dundas St W")).toEqual(["d"]);
  });

  it("needs every word, in any order", () => {
    expect(ids("dundas 2950")).toEqual(["d"]);
    expect(ids("dundas 12")).toEqual([]);
  });

  it("puts names that start with the text first, then other names, then details", () => {
    expect(ids("dundas")).toEqual(["d"]);
    expect(ids("junction")).toEqual(["a", "f", "d"]);
    expect(ids("12 junction")).toEqual(["f"]);
  });

  it("finds names with punctuation", () => {
    expect(ids("lamor")).toEqual(["c"]);
    expect(ids("st james")).toEqual(["b"]);
  });

  it("returns nothing for blank text and respects the limit", () => {
    expect(ids("  ")).toEqual([]);
    expect(ids("295")).toEqual(["d", "e"]);
    expect(ids("295", 1)).toEqual(["d"]);
  });
});
