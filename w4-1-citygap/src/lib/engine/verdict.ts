import { USES } from "../catalog";
import { integer, list, money, payback, percent, plural, sqft } from "../format";
import type { UseId, UseSimulation, Vacancy, Verdict } from "../types";
import type { CityModel } from "./city-model";

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** One line per use, for the comparison table and the brief. */
function useLine(result: UseSimulation): string {
  const { phrase, plural: uses } = USES[result.use];
  const stop = result.flags.find((flag) => flag.severity === "stop");
  if (stop) return stop.message;
  const visits = plural(Math.round(result.footTraffic.total), "visit");
  if (result.economics.paybackMonths === null) {
    return `${visits} a day and ${money(result.revenue.base)} a year do not cover this rent.`;
  }
  const rivals = result.competitors.filter((rival) => rival.distanceM <= 500).length;
  if (result.catchment.unmetSpend === 0) {
    return `${capitalize(uses)} nearby already meet demand, so ${phrase} would live on customers won from them.`;
  }
  if (result.viability === "weak" && rivals >= 2) {
    return `${visits} a day, with ${integer(rivals)} competitors already within 500 metres.`;
  }
  return `${visits} a day and ${money(result.revenue.base)} a year, repaid in ${payback(
    result.economics.paybackMonths,
  ).toLowerCase()}.`;
}

export function writeVerdict(
  model: CityModel,
  vacancy: Vacancy,
  uses: UseSimulation[],
  winner: UseId | null,
): Verdict {
  const perUse = uses.map((result) => ({ use: result.use, line: useLine(result) }));

  if (winner === null) {
    const open = uses.filter((result) => result.viability !== "blocked");
    const closest = open[0];
    if (!closest) {
      return {
        headline: "Nothing on the list can open here.",
        body: `Zoning or size rules out every business type we test in this ${sqft(vacancy.sqft)} unit. Consider an office, studio or storage tenant, or a zoning change.`,
        perUse,
      };
    }
    const settings = model.assumptions.uses[closest.use];
    const supportable = closest.uplift.supportableRentPsf;
    const gross = vacancy.askingRentPsf + vacancy.additionalRentPsf;
    return {
      headline: `No tenant works here at ${money(vacancy.askingRentPsf)} a square foot.`,
      body: `${capitalize(USES[closest.use].phrase)} comes closest, with ${money(
        closest.revenue.base,
      )} in yearly sales against ${money(closest.rent.annual)} in total rent. ${
        supportable > 1
          ? `It could support about ${money(supportable)} net, so the asking rent needs to come down or the lease needs a longer rent-free period.`
          : `Even free net rent would leave taxes and maintenance of ${money(vacancy.additionalRentPsf)} a square foot above what it can carry. Healthy rent for this use is ${percent(settings.rentRatio.high)} of sales or less, and this space asks for ${money(gross)} a square foot in total.`
      }`,
      perUse,
    };
  }

  const best = uses.find((result) => result.use === winner) as UseSimulation;
  const settings = model.assumptions.uses[winner];
  const area = model.neighborhoodById.get(vacancy.neighborhoodId);
  const place = area ? area.name : "this neighborhood";

  const headline =
    best.viability === "strong"
      ? `${capitalize(USES[winner].phrase)} is the best use for this space.`
      : `${capitalize(USES[winner].phrase)} is the best option here, with conditions.`;

  const sentences: string[] = [];
  if (best.catchment.unmetSpend > 0) {
    const demand = money(best.catchment.reachableDemand);
    sentences.push(
      best.catchment.reachableSupply > 0
        ? `People within reach of this address would spend about ${demand} a year at ${USES[winner].plural} close to home, and the ones here today can serve only ${money(best.catchment.reachableSupply)} of it.`
        : `People within reach of this address would spend about ${demand} a year at ${USES[winner].plural} close to home, and nobody nearby serves them yet.`,
    );
  } else {
    sentences.push(
      `${place} already has enough ${USES[winner].plural} on paper, so this one would grow by winning their customers.`,
    );
  }
  sentences.push(
    `With ${sqft(best.leasedSqft)}, ${USES[winner].phrase} could sell about ${money(
      best.revenue.base,
    )} a year, pay ${percent(best.rent.ratio, best.rent.ratio < 0.1 ? 1 : 0)} of that in rent and repay its fit-out in ${payback(
      best.economics.paybackMonths,
    ).toLowerCase()}.`,
  );
  if (best.revenue.limitedBy === "space") {
    sentences.push("Demand is deep enough that floor space, not customers, sets the limit.");
  } else if (best.rent.ratio > settings.rentRatio.high) {
    sentences.push(
      `Rent is above the healthy ceiling of ${percent(settings.rentRatio.high)}, so negotiate it before signing.`,
    );
  }

  /* The runner-up is whatever really ranks second, extras included. */
  const others = uses.filter((result) => result.use !== winner && result.viability !== "blocked");
  const second = others.find((result) => result.viability !== "weak");
  const weak = others
    .filter((result) => USES[result.use].core && result.viability === "weak")
    .slice(0, 2);
  const struggling =
    weak.length > 0 ? list(weak.map((result) => USES[result.use].phrase)) : undefined;
  if (second) {
    sentences.push(
      `${capitalize(USES[second.use].phrase)} is the runner-up at ${money(second.revenue.base)} a year${
        struggling ? `, while ${struggling} would struggle` : ""
      }.`,
    );
  } else if (struggling) {
    sentences.push(`${capitalize(struggling)} would struggle here.`);
  }
  return { headline, body: sentences.join(" "), perUse };
}
