import { USES } from "../catalog";
import * as format from "../format";
import type { SimulationFlag, UseId, UseSimulation, Vacancy, Viability } from "../types";
import type { Assumptions, UseAssumptions } from "./assumptions";
import type { RentLimits } from "./landlord";
import { exceeds } from "./math";

/** Rent shares are judged to a tenth of a percent and paybacks to a month. */
const RENT_STEP = 0.001;
const PAYBACK_STEP = 1;

/** What a landlord or a lender would check before calling a tenant safe. */
interface TenantCase {
  leasedSqft: number;
  revenue: number;
  rentRatio: number;
  paybackMonths: number | null;
  unmetSpend: number;
}

/**
 * Every test a business type fails. A "stop" rules it out. A "caution" is a condition to settle
 * first, so a type with none is a strong fit.
 */
export function findFlags(
  assumptions: Assumptions,
  vacancy: Vacancy,
  use: UseId,
  tenant: TenantCase,
): SimulationFlag[] {
  const { size, rentRatio: healthy } = assumptions.uses[use];
  const { strongPayback } = assumptions.viability;
  const { phrase, plural } = USES[use];
  const subject = capitalize(phrase);
  const flags: SimulationFlag[] = [];
  const stop = (code: string, message: string) => flags.push({ code, severity: "stop", message });
  const caution = (code: string, message: string) =>
    flags.push({ code, severity: "caution", message });

  if (vacancy.zoning.prohibited.includes(use)) {
    stop("zoning-prohibited", `The zoning here does not allow ${phrase}.`);
  }
  if (vacancy.sqft < size.min) {
    stop(
      "too-small",
      `${subject} needs at least ${format.sqft(size.min)} and this unit has ${format.sqft(vacancy.sqft)}.`,
    );
  } else if (tenant.leasedSqft / vacancy.sqft < assumptions.space.minShare) {
    stop(
      "too-large",
      `${subject} needs ${format.sqft(size.max)} at most, too little to fill a unit of ${format.sqft(vacancy.sqft)}.`,
    );
  }
  if (vacancy.zoning.conditional.includes(use)) {
    caution("zoning-conditional", `The zoning allows ${phrase} only with an approval, so get that first.`);
  }
  if (tenant.leasedSqft < vacancy.sqft && !flags.some((flag) => flag.code === "too-large")) {
    caution(
      "part-of-unit",
      `${subject} would take ${format.sqft(tenant.leasedSqft)}, so the unit has to be divided and the other ${format.sqft(vacancy.sqft - tenant.leasedSqft)} leased to someone else.`,
    );
  }
  if (tenant.revenue <= 0) {
    caution("no-sales", `Nobody within reach of this address would spend money at ${phrase}.`);
    return flags;
  }
  if (tenant.unmetSpend <= 0) {
    caution(
      "saturated",
      `The ${plural} nearby can already serve everyone, so sales would have to be won from them.`,
    );
  }
  if (exceeds(tenant.rentRatio, healthy.high, RENT_STEP)) {
    caution(
      "rent-heavy",
      `Rent would take ${format.percent(tenant.rentRatio, 1)} of sales. ${capitalize(plural)} stay healthy up to ${share(healthy.high)}.`,
    );
  }
  if (tenant.paybackMonths === null) {
    caution("no-payback", "Sales would not cover running costs and rent, so the fit-out is never repaid.");
  } else if (exceeds(tenant.paybackMonths, strongPayback, PAYBACK_STEP)) {
    caution(
      "slow-payback",
      `The fit-out takes ${format.payback(tenant.paybackMonths).toLowerCase()} to repay. A safe plan takes ${format.payback(strongPayback)} or less.`,
    );
  }
  return flags;
}

/**
 * strong: passes every test. workable: misses at least one, by no more than a lease can fix.
 * weak: misses by too much. blocked: cannot open here.
 */
export function judge(
  { viability }: Assumptions,
  settings: UseAssumptions,
  flags: SimulationFlag[],
  { paybackMonths, rentRatio }: TenantCase,
): Viability {
  if (flags.some((flag) => flag.severity === "stop")) return "blocked";
  if (paybackMonths === null) return "weak";
  if (exceeds(paybackMonths, viability.workablePayback, PAYBACK_STEP)) return "weak";
  if (exceeds(rentRatio, settings.rentRatio.high * viability.rentStretch, RENT_STEP)) return "weak";
  return flags.some((flag) => flag.severity === "caution") ? "workable" : "strong";
}

/**
 * The highest net rent per square foot at which a business passes the rent and payback tests for a
 * "strong" or a "workable" fit. Below zero when it could not pay even the additional rent.
 */
export function highestNetRent(
  { viability }: Assumptions,
  vacancy: Pick<Vacancy, "additionalRentPsf">,
  tenant: Pick<UseSimulation, "leasedSqft" | "revenue" | "rent" | "economics" | "fitOut">,
  fit: "strong" | "workable",
): number {
  const { base } = tenant.revenue;
  const strong = fit === "strong";
  const months = strong ? viability.strongPayback : viability.workablePayback;
  const bySales = base * tenant.rent.healthyHigh * (strong ? 1 : viability.rentStretch);
  const byPayback =
    base * tenant.economics.marginBeforeRent - tenant.fitOut.total / (months / 12);
  return Math.min(bySales, byPayback) / tenant.leasedSqft - vacancy.additionalRentPsf;
}

export function rentLimits(
  assumptions: Assumptions,
  vacancy: Parameters<typeof highestNetRent>[1],
  tenant: Parameters<typeof highestNetRent>[2],
): RentLimits {
  return {
    comfortable: highestNetRent(assumptions, vacancy, tenant, "strong"),
    highest: highestNetRent(assumptions, vacancy, tenant, "workable"),
  };
}

/** What a landlord would have to put toward the fit-out for it to be repaid as fast as a strong fit. */
export function landlordContribution(
  { viability }: Assumptions,
  tenant: Pick<UseSimulation, "economics" | "fitOut">,
): number {
  const repaid = tenant.economics.annualCashFlow * (viability.strongPayback / 12);
  return Math.max(0, tenant.fitOut.total - repaid);
}

/** 0.27 → "27%", 0.062 → "6.2%" */
function share(value: number): string {
  return format.percent(value, Number.isInteger(Math.round(value * 1000) / 10) ? 0 : 1);
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
