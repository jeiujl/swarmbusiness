import { describe, expect, it } from "vitest";
import { DEFAULT_MARGIN_RULES as DEFAULTS } from "@/data/margin-rules";
import { withFloors } from "@/lib/desk";
import { backToDefaults, changesIn, floorLabel, floorsSaved, overridesOf, readFloor, rulesWith } from "@/lib/floors";

describe("reading a floor", () => {
  it("takes it the way people write it", () => {
    for (const text of ["19", "19%", " 19 % ", "19.0", "0.19"]) {
      expect(readFloor(text, 0.26), text).toEqual({ value: 0.19 });
    }
    expect(readFloor("19,5", 0.26)).toEqual({ value: 0.195 });
    expect(readFloor("19.46", 0.26)).toEqual({ value: 0.195 });
    expect(readFloor("0", 0.26)).toEqual({ value: 0 });
    expect(readFloor("26", 0.26)).toEqual({ value: 0.26 }); // as high as the target is fine
  });

  it("says what is wrong with anything else", () => {
    expect(readFloor("", 0.26)).toEqual({ problem: "Type a number." });
    expect(readFloor("about 20", 0.26)).toEqual({ problem: "“about 20” is not a number." });
    expect(readFloor("-3", 0.26)).toEqual({ problem: "A floor is between 0% and 90%." });
    expect(readFloor("95", 0.99)).toEqual({ problem: "A floor is between 0% and 90%." });
    expect(readFloor("27", 0.26)).toEqual({
      problem: "The target here is 26%, and a floor cannot be above it.",
    });
  });

  it("shows whole numbers without a decimal", () => {
    expect([0.19, 0.195, 0, 0.07 * 3].map(floorLabel)).toEqual(["19%", "19.5%", "0%", "21%"]);
  });
});

describe("a draft of new floors", () => {
  const draft = { "wire.contract": "13", "wire.key": "9%", "breakers.counter": "50", "hvac-parts.key": "" };

  it("lists what changes and what cannot be saved, and forgets what stayed the same", () => {
    const { changes, problems } = changesIn(draft, DEFAULTS);
    expect(changes).toEqual([
      { key: "wire.contract", category: "wire", tier: "contract", from: 0.11, to: 0.13 },
    ]);
    expect(problems.map(({ key }) => key)).toEqual(["breakers.counter", "hvac-parts.key"]);
  });

  it("changes only those floors, and leaves the rules it started from alone", () => {
    const next = rulesWith(DEFAULTS, changesIn(draft, DEFAULTS).changes);
    expect(next.wire.floor).toEqual({ key: 0.09, contract: 0.13, standard: 0.14, counter: 0.18 });
    expect(next.wire.target).toEqual(DEFAULTS.wire.target);
    expect(next.breakers).toBe(DEFAULTS.breakers);
    expect(DEFAULTS.wire.floor.contract).toBe(0.11);
  });

  it("saves only what differs from the original, and comes back the same", () => {
    const next = rulesWith(DEFAULTS, changesIn(draft, DEFAULTS).changes);
    expect(overridesOf(next)).toEqual({ wire: { contract: 0.13 } });
    expect(withFloors(overridesOf(next))).toEqual(next);
    expect(overridesOf(DEFAULTS)).toEqual({});
  });

  it("goes back to the original by typing it over every floor that was changed", () => {
    const rules = withFloors({ wire: { contract: 0.13 }, belts: { key: 0.2, counter: 0.4 } });
    const back = backToDefaults(rules);
    expect(back).toEqual({ "wire.contract": "11%", "belts.key": "23%", "belts.counter": "37%" });
    expect(overridesOf(rulesWith(rules, changesIn(back, rules).changes))).toEqual({});
    expect(backToDefaults(DEFAULTS)).toEqual({});
  });
});

describe("what the desk says when floors are saved", () => {
  it("speaks of one floor as one, and of prices as many as there are", () => {
    expect(floorsSaved(1, 1)).toEqual({ title: "1 floor saved", body: "1 price on open orders is under it now." });
    expect(floorsSaved(1, 3).body).toBe("3 prices on open orders are under it now.");
    expect(floorsSaved(2, 1).body).toBe("1 price on open orders is under them now.");
    expect(floorsSaved(1, 0).body).toBe("Open orders are held to it from now on.");
    expect(floorsSaved(4, 0)).toEqual({ title: "4 floors saved", body: "Open orders are held to them from now on." });
  });
});
