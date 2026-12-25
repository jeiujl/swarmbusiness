import { USES } from "../catalog";
import { money, moneyRange, payback, percent, plural, rate, sqft } from "../format";
import type { UseId, UseSimulation, Vacancy, Verdict } from "../types";
import type { CityModel } from "./city-model";
import { highestNetRent, landlordContribution } from "./viability";

/*
 * Everything here is meant to be read out loud. Each sentence follows from a rule in `viability.ts`,
 * so the words and the label can never disagree:
 * strong    passes every test at the asking rent
 * workable  can sign at the asking rent, with at least one condition
 * weak      cannot pay the asking rent
 */

export function writeVerdict(
  model: CityModel,
  vacancy: Vacancy,
  uses: UseSimulation[],
  winner: UseId | null,
): Verdict {
  const perUse = uses.map((result) => ({ use: result.use, line: useLine(model, result) }));
  const best = uses[0];
  if (best.viability === "blocked") return { ...nothingFits(model, vacancy, uses), perUse };
  if (winner === null) return { ...nothingPays(model, vacancy, uses), perUse };
  return {
    headline: `${capitalize(USES[winner].phrase)} is the best ${
      best.viability === "strong" ? "fit for this space" : `option here, ${mainCondition(best)}`
    }.`,
    body: [
      need(best),
      sales(best),
      safety(model, vacancy, best),
      ...otherConditions(vacancy, best),
      comparison(uses),
    ]
      .filter(Boolean)
      .join(" "),
    perUse,
  };
}

/* ------------------------------ A recommendation ------------------------------ */

const NEEDS_APPROVAL = "The zoning allows it only with an approval, so settle that first.";

const CONDITIONS: Record<string, string> = {
  "zoning-conditional": "once the zoning is approved",
  "part-of-unit": "if the unit is divided",
  "rent-heavy": "but the rent is a stretch",
  "slow-payback": "but it pays back slowly",
  saturated: "but it must win its customers from others",
};

/** The condition to settle first, in the order a deal would meet them. */
function mainCondition(result: UseSimulation): string {
  const code = Object.keys(CONDITIONS).find((candidate) => hasFlag(result, candidate));
  return code ? CONDITIONS[code] : "with conditions";
}

/** What people nearby spend, and how much of it no shop can serve. */
function need({ use, catchment }: UseSimulation): string {
  const { plural: shops } = USES[use];
  if (catchment.unmetSpend <= 0) return `The ${shops} here can already serve everyone nearby.`;
  const spending = `People nearby would spend ${money(catchment.reachableDemand)} a year at local ${shops}`;
  return catchment.reachableSupply > 0
    ? `${spending}, ${money(catchment.unmetSpend)} more than the ones here can serve.`
    : `${spending}, and nobody serves them yet.`;
}

function sales({ use, leasedSqft, revenue, capture }: UseSimulation): string {
  const source =
    capture.fromTransit > revenue.base / 2
      ? "more than half of it from transit riders passing the door"
      : capture.unmetCaptured > 0
        ? `about ${money(capture.unmetCaptured)} of it from that unmet spending`
        : "all of it won from them";
  return `In ${sqft(leasedSqft)}, ${USES[use].phrase} could sell ${moneyRange(
    revenue.low,
    revenue.high,
  )} a year, ${source}.`;
}

/** Rent and payback, and what would make both comfortable when they are not. */
function safety(model: CityModel, vacancy: Vacancy, result: UseSimulation): string {
  const slow = hasFlag(result, "slow-payback");
  const facts = `Rent would take ${percent(result.rent.ratio, result.rent.ratio < 0.1 ? 1 : 0)} of sales and the fit-out ${
    slow ? `takes ${months(result)} to repay` : `is repaid in ${months(result)}`
  }.`;
  if (hasFlag(result, "rent-heavy")) {
    const comfortable = highestNetRent(model.assumptions, vacancy, result, "strong");
    return comfortable >= model.assumptions.uplift.tokenRentPsf
      ? `${facts} At ${rate(comfortable)} a square foot instead of ${rate(vacancy.askingRentPsf)}, it would be a comfortable deal.`
      : `${facts} It would take a lower rent and help with the fit-out to make that comfortable.`;
  }
  return slow
    ? `${facts} If the landlord put ${money(
        landlordContribution(model.assumptions, result),
      )} toward it, that would come down to ${payback(model.assumptions.viability.strongPayback)}.`
    : facts;
}

/** Conditions that the headline or the rent sentence has not already covered. */
function otherConditions(vacancy: Vacancy, result: UseSimulation): string[] {
  const sentences: string[] = [];
  if (hasFlag(result, "zoning-conditional")) sentences.push(NEEDS_APPROVAL);
  if (hasFlag(result, "part-of-unit")) {
    sentences.push(
      `The other ${sqft(vacancy.sqft - result.leasedSqft)} would need a second tenant.`,
    );
  }
  return sentences;
}

/**
 * The runner-up, and the coffee shop. It is the tenant people suggest first, so the verdict says
 * why not.
 */
function comparison(uses: UseSimulation[]): string {
  const [best, second] = uses;
  const coffee = uses.find((result) => result.use === "coffee");
  const sentences: string[] = [];
  if (second.viability === "strong" || second.viability === "workable") {
    sentences.push(
      `${capitalize(USES[second.use].phrase)} comes second with ${visits(second)} a day and ${moneyRange(
        second.revenue.low,
        second.revenue.high,
      )} in sales.`,
    );
  } else {
    sentences.push("Nothing else we tested works here.");
  }
  if (best.use !== "coffee" && coffee?.viability === "weak" && coffee.revenue.base > 0) {
    sentences.push(`A coffee shop would get ${visits(coffee)} a day, too few to pay this rent.`);
  }
  return sentences.join(" ");
}

/* ------------------------------ No recommendation ----------------------------- */

/** Every open type needs a lower rent. Says how much lower, and for whom. */
function nothingPays(
  { assumptions }: CityModel,
  vacancy: Vacancy,
  uses: UseSimulation[],
): Pick<Verdict, "headline" | "body"> {
  const { tokenRentPsf } = assumptions.uplift;
  const asking = vacancy.askingRentPsf;
  const [closest, next] = uses.filter((result) => result.viability === "weak");
  const highest = closest.uplift.supportableRentPsf;
  if (highest < tokenRentPsf) {
    const costs =
      vacancy.additionalRentPsf >= 1
        ? ` on top of the ${rate(vacancy.additionalRentPsf)} a square foot for taxes and maintenance`
        : "";
    return {
      headline: "No business type we tested works here at any rent.",
      body: `None of them could pay more than a token rent${costs}, so asking for less will not fill this space. Look for a tenant that does not live on walk-in sales, such as an office or a studio.`,
    };
  }
  const gap = percent(1 - highest / asking);
  const sentences = [
    `${capitalize(USES[closest.use].phrase)} comes closest. It could sell ${moneyRange(
      closest.revenue.low,
      closest.revenue.high,
    )} a year and pay up to ${rate(highest)} a square foot, ${
      gap === "0%" ? "just" : gap
    } below the asking rent.`,
  ];
  if (hasFlag(closest, "zoning-conditional")) sentences.push(NEEDS_APPROVAL);
  if (next && next.uplift.supportableRentPsf >= Math.max(tokenRentPsf, asking / 2)) {
    const { use, uplift } = next;
    sentences.push(
      `${capitalize(USES[use].phrase)} could pay up to ${rate(uplift.supportableRentPsf)}.`,
    );
  }
  return {
    headline: `No business type we tested works here at ${rate(asking)} a square foot.`,
    body: sentences.join(" "),
  };
}

/** Size or zoning rules out every type. A zoning change only helps when one of them would fit. */
function nothingFits(
  { assumptions }: CityModel,
  vacancy: Vacancy,
  uses: UseSimulation[],
): Pick<Verdict, "headline" | "body"> {
  const headline = "None of the business types we tested can open here.";
  const size = sqft(vacancy.sqft);
  const barred = uses.filter((result) => !hasFlag(result, "too-small") && !hasFlag(result, "too-large"));
  if (barred.length > 0) {
    const reasons =
      barred.length === uses.length
        ? "The zoning does not allow any of them"
        : `The zoning does not allow ${barred.length} of them, and ${size} is the wrong size for the others`;
    return {
      headline,
      body: `${reasons}. A zoning change could open it up. Until then, look for an office, a studio or storage.`,
    };
  }
  const [smallest] = [...uses].sort(
    (a, b) => assumptions.uses[a.use].size.min - assumptions.uses[b.use].size.min,
  );
  return {
    headline,
    body: hasFlag(smallest, "too-small")
      ? `The unit has ${size}. Even ${USES[smallest.use].phrase}, the smallest of them, needs ${sqft(assumptions.uses[smallest.use].size.min)}. Look for a smaller format, such as a takeout counter or a repair shop.`
      : `At ${size} the unit is too large for all of them. Look for one large tenant, or divide it into several units.`,
  };
}

/* ------------------------------- One line per type ----------------------------- */

function useLine({ assumptions }: CityModel, result: UseSimulation): string {
  const { viability, flags, revenue, uplift } = result;
  const decisive = flags.find(({ severity, code }) => severity === "stop" || code === "no-sales");
  if (decisive) return decisive.message;
  const traffic = `${capitalize(visits(result))} a day`;
  const range = moneyRange(revenue.low, revenue.high);
  if (viability === "weak") {
    return uplift.supportableRentPsf >= assumptions.uplift.tokenRentPsf
      ? `${traffic}, enough to pay ${rate(uplift.supportableRentPsf)} a square foot but not the asking rent.`
      : `${traffic}, too few to pay more than a token rent.`;
  }
  const outlook = hasFlag(result, "slow-payback")
    ? `takes ${months(result)} to repay`
    : `is repaid in ${months(result)}`;
  return `${traffic} and ${range} a year. The fit-out ${outlook}.`;
}

/* ----------------------------------- Phrases ----------------------------------- */

function hasFlag(result: UseSimulation, code: string): boolean {
  return result.flags.some((flag) => flag.code === code);
}

function visits(result: UseSimulation): string {
  const count = Math.round(result.footTraffic.total);
  return count < 1 ? "less than one visit" : plural(count, "visit");
}

function months(result: UseSimulation): string {
  return payback(result.economics.paybackMonths).toLowerCase();
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
