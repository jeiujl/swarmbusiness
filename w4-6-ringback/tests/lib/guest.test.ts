import { describe, expect, it } from "vitest";
import {
  cleanGuest,
  codeFor,
  GUEST_LIMITS,
  guestAreas,
  packGuest,
  PROVINCES,
  shortNameOf,
  STATES,
  unpackGuest,
} from "@/lib/guest";
import { calendarFor } from "@/lib/holidays";
import type { GuestProfile } from "@/lib/types";

const KOWALCZYK: GuestProfile = {
  name: "Kowalczyk Plumbing & Heating Ltd.",
  trade: "plumbing",
  city: "Hamilton",
  region: "ON",
  areaCode: "905",
  ownerName: "Stan",
  areas: ["Dundas", "Stoney Creek", "Westdale"],
  outside: "Brantford",
};

describe("what a rep types", () => {
  it("comes back as it was when there is nothing wrong with it", () => {
    expect(cleanGuest(KOWALCZYK)).toEqual(KOWALCZYK);
  });

  it("needs a name, a trade, a city and a province or state", () => {
    for (const missing of ["name", "trade", "city", "region"] as const) {
      expect(cleanGuest({ ...KOWALCZYK, [missing]: undefined }), missing).toBeNull();
      expect(cleanGuest({ ...KOWALCZYK, [missing]: "  " }), missing).toBeNull();
    }
    expect(cleanGuest({ ...KOWALCZYK, trade: "catering" })).toBeNull();
    expect(cleanGuest({ ...KOWALCZYK, region: "ZZ" })).toBeNull();
    expect(cleanGuest({ ...KOWALCZYK, name: "!!!" })).toBeNull();
    for (const junk of [null, undefined, 7, "Kowalczyk", [], () => {}]) {
      expect(cleanGuest(junk)).toBeNull();
    }
  });

  it("fills in the rest", () => {
    const { name, trade, city, region } = KOWALCZYK;
    expect(cleanGuest({ name, trade, city, region })).toEqual({
      name,
      trade,
      city,
      region,
      areaCode: "555",
      ownerName: "",
      areas: [],
      outside: "Fairhaven",
    });
  });

  it("is tidied: spaces, line breaks, small letters, doubles", () => {
    const messy = {
      ...KOWALCZYK,
      name: "  Kowalczyk\n Plumbing\t& Heating   Ltd. ",
      region: " on",
      areas: ["Dundas", "dundas ", "", 4, "Stoney\u0000 Creek", "Westdale"],
    };
    expect(cleanGuest(messy)).toEqual(KOWALCZYK);
  });

  it("is cut to length without breaking a letter", () => {
    const long = cleanGuest({ ...KOWALCZYK, name: "é".repeat(200), areas: Array(40).fill("x") });
    expect([...(long?.name ?? "")]).toHaveLength(GUEST_LIMITS.name);
    const many = Array.from({ length: 40 }, (_, index) => `Area ${index}`);
    expect(cleanGuest({ ...KOWALCZYK, areas: many })?.areas).toHaveLength(GUEST_LIMITS.areas);
  });

  it("never turns away a call from a town the shop drives to", () => {
    const both = cleanGuest({ ...KOWALCZYK, areas: ["Fairhaven", "Dundas"], outside: "dundas" });
    expect(both?.areas).toEqual(["Fairhaven", "Dundas"]);
    expect(both?.outside).toBe("Millbrook");
  });

  it("only takes an area code a phone company could give out", () => {
    for (const code of ["", "12", "105", "abc", 905]) {
      expect(cleanGuest({ ...KOWALCZYK, areaCode: code })?.areaCode).toBe("555");
    }
  });
});

describe("where it drives to", () => {
  it("is what was typed, or the ends of any town", () => {
    expect(guestAreas(KOWALCZYK)).toEqual(KOWALCZYK.areas);
    const blank = guestAreas({ ...KOWALCZYK, areas: [], outside: "Riverside" });
    expect(blank).toContain("Downtown");
    expect(blank).not.toContain("Riverside");
  });
});

describe("what people call it", () => {
  it.each([
    ["Kowalczyk Plumbing & Heating Ltd.", "Kowalczyk"],
    ["Reliable Air", "Reliable Air"],
    ["Arctic Air Conditioning", "Arctic Air"],
    ["Smith and Sons Roofing Inc.", "Smith and Sons"],
    ["A & B Drains", "A & B"],
    ["The Drain Guys", "The Drain Guys"],
    ["Roofing Company", "Roofing Company"],
    ["Drainworks", "Drainworks"],
    ["Lee, Tran & Co.", "Lee, Tran"],
    ["Plumbing", "Plumbing"],
  ])("%s is %s", (name, short) => {
    expect(shortNameOf(name)).toBe(short);
  });
});

describe("the letters on its job numbers", () => {
  it.each([
    ["Kowalczyk Plumbing", "KO"],
    ["Smith and Sons Roofing", "SS"],
    ["The Drain Guys", "DG"],
    ["Étienne Électrique", "EE"],
    ["1-800-DRAIN", "DR"],
    ["7", "JB"],
    ["株式会社", "JB"],
  ])("%s gets %s", (name, code) => {
    expect(codeFor(name)).toBe(code);
  });

  it("are never another shop’s", () => {
    expect(codeFor("Nolan Lee Plumbing", ["NL", "SA", "RC"])).toBe("NO");
    expect(codeFor("N L", ["NL"])).toBe("NB");
    for (const name of ["Nolan Lee", "Sam Adams", "Ray Chen", "N", "7"]) {
      const code = codeFor(name, ["NL", "SA", "RC"]);
      expect(code).toMatch(/^[A-Z]{2}$/);
      expect(["NL", "SA", "RC"]).not.toContain(code);
    }
  });
});

describe("in a link", () => {
  it("arrives as it was sent, in letters a link can carry", () => {
    for (const profile of [
      KOWALCZYK,
      { ...KOWALCZYK, name: "Plomberie Élan ???>>>", city: "Montréal", region: "QC" },
      { ...KOWALCZYK, name: "水道屋 🔧", areas: [] },
    ]) {
      const packed = packGuest(profile);
      expect(packed).toMatch(/^[\w-]+$/);
      expect(unpackGuest(packed)).toEqual(profile);
    }
  });

  it("is ignored when it is damaged", () => {
    const packed = packGuest(KOWALCZYK);
    for (const junk of ["", "%%%", packed.slice(4), packed.slice(0, -9), btoa("[]"), btoa("7")]) {
      expect(unpackGuest(junk), junk).toBeNull();
    }
    expect(unpackGuest(btoa(JSON.stringify({ ...KOWALCZYK, note: "x".repeat(9000) })))).toBeNull();
  });
});

it("knows every province, territory and state once", () => {
  expect(PROVINCES).toHaveLength(13);
  expect(STATES).toHaveLength(51);
  const codes = [...PROVINCES, ...STATES].map(({ code }) => code);
  expect(new Set(codes).size).toBe(64);
  for (const { code, name } of [...PROVINCES, ...STATES]) {
    expect(code).toMatch(/^[A-Z]{2}$/);
    expect(name).toMatch(/^[A-Z][A-Za-z ]+$/);
  }
  // California and Canada share two letters.
  expect(calendarFor("CA")).toBe("US");
  for (const { code } of PROVINCES) expect(calendarFor(code), code).not.toBe("US");
  for (const { code } of STATES) expect(calendarFor(code), code).toBe("US");
});
