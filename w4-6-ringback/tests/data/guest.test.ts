import { describe, expect, it } from "vitest";
import { guestShop } from "@/data/guest";
import { historyOf } from "@/data/history";
import { scenariosFor } from "@/data/scenarios";
import { buildSeed } from "@/data/seed";
import { defaultSettings, factoryAreas } from "@/data/settings";
import { demoShopFor, GUEST_TRADES, SHOPS } from "@/data/shops";
import { buildSeedThread } from "@/data/threads";
import { buildRun } from "@/lib/engine";
import { summarize } from "@/lib/metrics";
import { resolveActivity } from "@/lib/resolve";
import type { GuestProfile, ResolvedCall, Shop, Trade } from "@/lib/types";

const DAY = "2026-12-23";
const SUMMER = "2027-07-14";

const NAMES: Partial<Record<Trade, string>> = {
  plumbing: "Brazos Bend Plumbing",
  hvac: "Lone Oak Heating & Air",
  roofing: "Pecan Street Roofing",
  electrical: "Bluebonnet Electric",
  restoration: "High Creek Restoration",
};

const profile = (trade: Trade, over: Partial<GuestProfile> = {}): GuestProfile => ({
  name: NAMES[trade] ?? trade,
  trade,
  city: "Austin",
  region: "TX",
  areaCode: "512",
  ownerName: "Rosa",
  areas: ["Hyde Park", "Zilker", "Mueller"],
  outside: "Bastrop",
  ...over,
});

const monthOf = (shop: Shop, day = DAY) => {
  const settings = defaultSettings(shop);
  return resolveActivity({ shop, settings, ...buildSeed(shop, day) });
};

const sourceFor = (trade: Trade) =>
  SHOPS.find(({ id }) => id === demoShopFor(trade)) ?? (SHOPS[0] as Shop);

describe.each(GUEST_TRADES)("a guest in %s", (trade) => {
  const guest = profile(trade);
  const shop = guestShop(guest);
  const source = sourceFor(trade);
  const settings = defaultSettings(shop);
  const local = new Set([...guest.areas, guest.outside]);

  it("is called what it is called", () => {
    expect(shop).toMatchObject({ id: "guest", name: guest.name, city: "Austin", region: "TX" });
    expect(SHOPS.map(({ code }) => code)).not.toContain(shop.code);
    expect(shop.techs).toEqual(source.techs);
  });

  it("opens with its own owner, area code, towns and holidays", () => {
    expect(settings.escalation.ownerName).toBe("Rosa");
    expect(settings.escalation.ownerNumber).toMatch(/^512-•••-••\d\d$/);
    expect(settings.serviceAreas).toEqual(guest.areas);
    expect(settings.holidays).toBe("US");
    expect(settings.jobValues).toEqual(defaultSettings(source).jobValues);
  });

  it("has the month of the demo shop in its trade, to the dollar", () => {
    for (const day of [DAY, SUMMER]) {
      const ours = monthOf(shop, day);
      const theirs = monthOf({ ...source, region: "TX" }, day);
      expect(ours.calls).toHaveLength(theirs.calls.length);
      const { calls } = monthOf(source, day);
      const { missed, conversations, booked, revenue } = summarize(calls);
      expect(summarize(ours.calls)).toMatchObject({ missed, conversations, booked, revenue });
    }
  });

  it("takes every call in its own town", () => {
    const { calls, jobs } = monthOf(shop);
    for (const { caller, id } of calls) {
      expect(caller.maskedNumber, id).toMatch(/^512-•••-••\d\d$/);
      if (caller.area !== null) expect(local, id).toContain(caller.area);
    }
    for (const { id, area } of jobs) {
      expect(id.startsWith(`${shop.code}-`)).toBe(true);
      expect(local, id).toContain(area);
    }
    // A caller from outside the area is still from outside.
    const outside = (list: readonly ResolvedCall[], areas: readonly string[]) =>
      list.filter(({ caller }) => caller.area && !areas.includes(caller.area)).length;
    expect(outside(calls, guest.areas)).toBe(
      outside(monthOf(source).calls, factoryAreas(demoShopFor(trade))),
    );
  });

  it("never mentions the demo shop’s city", () => {
    const { calls } = monthOf(shop);
    const said = [
      ...calls.flatMap((call) => buildSeedThread(call, shop, DAY).map(({ text }) => text)),
      ...calls.map(({ note }) => note),
      ...[DAY, SUMMER].flatMap((day) =>
        scenariosFor(shop, day).map(({ id: _id, ...scenario }) => JSON.stringify(scenario)),
      ),
    ].join("\n");
    const places = [...factoryAreas(demoShopFor(trade)), source.city, source.shortName];
    for (const place of places) {
      expect(said.match(new RegExp(`.{0,40}\\b${place}\\b.{0,20}`, "i"))?.[0]).toBeUndefined();
    }
    expect(said).toContain(guest.name);
  });

  it("knows every town the scripts and the log mention", () => {
    const known = new Set([...factoryAreas(demoShopFor(trade))]);
    const strays = new Set(
      [
        ...monthOf(source).calls.map(({ caller }) => caller.area),
        ...scenariosFor(source, DAY).map(({ caller }) => caller.area),
      ].filter((area): area is string => area !== null && !known.has(area)),
    );
    // Each of these has to become the guest's far town, so they are listed by name in data/guest.
    const moved = [
      ...monthOf(shop).calls.map(({ caller }) => caller.area),
      ...scenariosFor(shop, DAY).map(({ caller }) => caller.area),
    ];
    for (const stray of strays) expect(moved).not.toContain(stray);
    expect(moved).toContain("Bastrop");
  });

  it("plays every script to the end, and ends each one the way the demo shop does", () => {
    for (const day of [DAY, SUMMER]) {
      const ours = scenariosFor(shop, day);
      const theirs = scenariosFor(source, day);
      expect(ours.map(({ id }) => id)).toEqual(theirs.map(({ id }) => id));
      expect(scenariosFor(shop, day)[0]).toBe(ours[0]);
      const { jobs } = buildSeed(shop, day);
      for (const [index, scenario] of ours.entries()) {
        expect(scenario.shopId).toBe("guest");
        const run = buildRun({ scenario, shop, settings, demoDay: day, jobs });
        const original = buildRun({
          scenario: theirs[index] ?? scenario,
          shop: source,
          settings: defaultSettings(source),
          demoDay: day,
          jobs: buildSeed(source, day).jobs,
        });
        expect(run.call.shopId).toBe("guest");
        expect(run.job?.status, scenario.id).toBe(original.job?.status);
        expect(run.call.result, scenario.id).toBe(original.call.result);
        expect(run.job?.techId, scenario.id).toBe(original.job?.techId);
      }
    }
  });
});

describe("words that go with a place", () => {
  const talk = (area: string) =>
    JSON.stringify(historyOf(guestShop(profile("plumbing", { areas: [area] }))));

  it("move with it, in the caller’s own spelling", () => {
    const moved = talk("Hyde Park");
    expect(moved).toContain("i have a restaurant in hyde park");
    expect(moved).not.toMatch(/the hyde park/i);
  });

  it("do not get caught in the shop’s own name", () => {
    const shop = guestShop(profile("plumbing", { name: "Danforth Plumbing", areas: ["Leaside"] }));
    const { calls } = monthOf(shop);
    const [texted] = calls.filter((call) => call.textBackSec !== null);
    const greeting = texted && buildSeedThread(texted, shop, DAY)[1]?.text;
    expect(greeting).toContain("Danforth Plumbing here");
  });
});

it("gives a guest without neighbourhoods the ends of any town", () => {
  const shop = guestShop(profile("roofing", { areas: [] }));
  const areas = new Set(monthOf(shop).calls.map(({ caller }) => caller.area));
  expect(areas).toContain("Downtown");
  expect(areas.size).toBeGreaterThan(8);
});
