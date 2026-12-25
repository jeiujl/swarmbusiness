import { describe, expect, it } from "vitest";
import { loadDemoFromDisk } from "../../../scripts/load-demo";
import { USES } from "../catalog";
import { moneyRange, rate } from "../format";
import { ASSUMPTIONS, buildCityModel, simulateAllNow } from ".";

const { dataset, geometry } = loadDemoFromDisk();
const model = buildCityModel(dataset, geometry);
const simulations = Object.values(simulateAllNow(model));

const sentences = simulations.flatMap(({ vacancyId, uses, verdict }) => [
  ...[verdict.headline, verdict.body, ...verdict.perUse.map(({ line }) => line)],
  ...uses.flatMap(({ flags }) => flags.map(({ message }) => message)),
].map((text) => ({ vacancyId, text })));
const reasons = Object.values(model.neighborhoods).flatMap(({ id, missing }) =>
  missing.map(({ reason }) => ({ vacancyId: id, text: reason })),
);

describe("everything the engine writes", () => {
  it("is made of finished sentences without broken figures or product jargon", () => {
    for (const { vacancyId, text } of [...sentences, ...reasons]) {
      expect(text, vacancyId).toMatch(/^[A-Z0-9][^]*\.$/);
      expect(text, vacancyId).not.toMatch(/NaN|undefined|Infinity|n\/a|null| {2}|\.\.| \.| ,|−|—|–/);
      expect(text, vacancyId).not.toMatch(/\b(use case|use|uses|psf|catchment|recoverable|capture)\b/i);
      expect(text, vacancyId).not.toMatch(/\ba (?!uni)[aeiou]|\ban [^aeiou]/i);
    }
  });

  it("matches the label: best fit only when nothing is in the way", () => {
    for (const { uses, winner, verdict } of simulations) {
      const best = uses[0];
      if (!winner) {
        expect(verdict.headline).toMatch(/^(No business type|None of the business types)/);
        continue;
      }
      const phrase = USES[winner].phrase;
      expect(verdict.headline.toLowerCase()).toContain(phrase);
      if (best.viability === "strong") {
        expect(best.flags).toEqual([]);
        expect(verdict.headline).toMatch(/is the best fit for this space\.$/);
      } else {
        expect(best.flags.length).toBeGreaterThan(0);
        expect(verdict.headline).toContain("is the best option here, ");
      }
      expect(verdict.body).toContain(moneyRange(best.revenue.low, best.revenue.high));
    }
  });

  it("names a rent that would work whenever a lower rent is the answer", () => {
    for (const { uses, winner, verdict } of simulations) {
      if (winner || uses[0].viability === "blocked") continue;
      const highest = uses[0].uplift.supportableRentPsf;
      const quoted = rate(highest);
      if (highest >= ASSUMPTIONS.uplift.tokenRentPsf) expect(verdict.body).toContain(`pay up to ${quoted} a square foot`);
      else expect(verdict.headline).toContain("at any rent");
      for (const { uplift, viability } of uses.slice(1)) {
        if (viability === "weak") {
          expect(uplift.supportableRentPsf).toBeLessThanOrEqual(uses[0].uplift.supportableRentPsf);
        }
      }
    }
  });

  it("tells the one-minute story at 2950 Dundas St W", () => {
    const { verdict, winner } = simulations.find(({ vacancyId }) => vacancyId === "2950-dundas-st-w")!;
    expect(winner).toBe("grocery");
    expect(verdict.headline).toBe("A small-format grocery is the best fit for this space.");
    expect(verdict.body).toMatch(/A gym comes second with \d+ visits a day/);
    expect(verdict.body).toMatch(/A coffee shop would get \d+ visits a day, too few to pay this rent\.$/);
  });
});
