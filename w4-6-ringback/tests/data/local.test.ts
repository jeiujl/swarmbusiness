import { describe, expect, it } from "vitest";
import { guestShop } from "@/data/guest";
import { historyOf } from "@/data/history";
import { SUMMIT_HISTORY } from "@/data/history/summit";
import { spokenIn } from "@/data/local";
import { scenariosFor } from "@/data/scenarios";
import { summitScenarios } from "@/data/scenarios/summit";
import { isCoolingSeason } from "@/data/season";
import { defaultSettings } from "@/data/settings";
import { GUEST_TRADES, SHOPS } from "@/data/shops";
import type { GuestProfile, Shop, Trade } from "@/lib/types";

const WINTER = "2026-12-23";
const SUMMER = "2027-07-14";

const guestIn = (region: string, trade: Trade): GuestProfile => ({
  name: "Pecan Street Services",
  trade,
  city: "Marble Falls",
  region,
  areaCode: "830",
  ownerName: "Rosa",
  areas: ["Hyde Park", "Zilker"],
  outside: "Bastrop",
});

/** Names things in the code. Nobody ever reads them. */
const IDS = ["id", "shopId", "issue", "issueId", "tech", "techId"];

function strings(value: unknown): string[] {
  if (typeof value === "string") return [value];
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, child]) => (IDS.includes(key) ? [] : strings(child)));
}

/** Every word a visitor could read about a shop. */
const wordsOf = (shop: Shop) =>
  strings([
    historyOf(shop),
    ...[WINTER, SUMMER].flatMap((day) => scenariosFor(shop, day)),
    defaultSettings(shop),
  ]).join("\n");

describe("a shop in the United States", () => {
  it.each(GUEST_TRADES)("sounds American in %s", (trade) => {
    const words = wordsOf(guestShop(guestIn("TX", trade)));
    const canadian =
      /.{0,30}(?<!\p{L})(strata|council|worksafebc|wsib|wcb|hst|gst|hydro|garburator|storeys?|neighbours?|colours?|labour|grey|centre|cheque|cres|n[ew]|s[ew])(?!\p{L}).{0,20}/iu;
    expect(words.match(canadian)?.[0]).toBeUndefined();
  });

  it("feels the heat in Fahrenheit", () => {
    const words = wordsOf(guestShop(guestIn("TX", "hvac")));
    expect(words).toContain("its 57 in here");
    expect(words).toContain("the house is down to 57 degrees");
    expect(words).toContain("Reads 90, set to 72");
  });
});

describe("a shop elsewhere in Canada", () => {
  it("keeps the spelling and the Celsius, and loses the words of one province", () => {
    const inManitoba = wordsOf(guestShop(guestIn("MB", "roofing")));
    expect(inManitoba).toContain("storeys");
    expect(inManitoba).toContain("a 24 unit condo");
    expect(inManitoba).toContain("Condo board needs a report");
    expect(inManitoba).toContain("Hydro is on the way");
    expect(inManitoba).not.toMatch(/strata|worksafe/i);
    const inAlberta = wordsOf(guestShop(guestIn("AB", "roofing")));
    expect(inAlberta).toContain("Power company is on the way");
    expect(wordsOf(guestShop(guestIn("ON", "hvac")))).toContain("its 14 in here");
  });

  it("keeps everything that is said in its own province", () => {
    const inBritishColumbia = wordsOf(guestShop(guestIn("BC", "roofing")));
    expect(inBritishColumbia).toContain("24 unit strata");
    expect(inBritishColumbia).toContain("WorkSafeBC");
  });
});

describe("temperatures", () => {
  it("are filled in for the demo shops", () => {
    for (const shop of SHOPS) expect(wordsOf(shop)).not.toMatch(/\{-?\d/);
    expect(wordsOf(SHOPS[1] as Shop)).toContain("its 14 in here");
  });

  it("are never written as a bare number, which no other country could read", () => {
    const written = JSON.stringify([SUMMIT_HISTORY, summitScenarios(true), summitScenarios(false)]);
    const bare =
      /.{0,30}(?<![\d{])\d\d(?= degrees| in here| inside| upstairs| up there| and (?:climbing|dropping)| already)|set to \d.{0,20}|"thermostat":"\d.{0,20}/i;
    expect(written.match(bare)?.[0]).toBeUndefined();
  });
});

describe("spokenIn", () => {
  it("keeps the caller’s own capitals", () => {
    const spoken = spokenIn("TX");
    expect(spoken("Neighbours say the colour is grey.")).toBe("Neighbors say the color is gray.");
    expect(spoken("Strata council met, the strata voted")).toBe("Condo board met, the condo voted");
    expect(spoken("113 grousewing cres nw, bowness")).toBe("113 grousewing cir, bowness");
    expect(spoken("Wants our WSIB clearance")).toBe("Wants our workers’ comp clearance");
  });

  it("leaves longer words alone", () => {
    expect(spokenIn("TX")("2150 Harbourstone St, Crescent Heights, renovated")).toBe(
      "2150 Harbourstone St, Crescent Heights, renovated",
    );
  });
});

describe("the season", () => {
  const cooling = (region: string) =>
    Array.from({ length: 12 }, (_, month) => month + 1).filter((month) =>
      isCoolingSeason(`2027-${String(month).padStart(2, "0")}-15`, region),
    );

  it("runs longer the further south a shop is", () => {
    expect(cooling("AB")).toEqual([5, 6, 7, 8, 9]);
    expect(cooling("GA")).toEqual([4, 5, 6, 7, 8, 9, 10]);
    expect(cooling("TX")).toEqual([3, 4, 5, 6, 7, 8, 9, 10, 11]);
  });

  it("decides which emergency a prospect sees", () => {
    const first = (region: string) =>
      scenariosFor(guestShop(guestIn(region, "hvac")), "2027-10-20")[0]?.id;
    expect(first("TX")).toBe("no-cooling");
    expect(first("AB")).toBe("no-heat");
  });
});
