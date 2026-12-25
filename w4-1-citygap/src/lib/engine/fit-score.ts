import { FIT_COMPONENT_IDS, type FitComponent, type FitComponentId } from "../types";
import type { Assumptions, UseAssumptions } from "./assumptions";
import { scale, scaleLog } from "./math";

export interface FitInputs {
  paybackMonths: number | null;
  /** Unmet spending won in a year. */
  unmetCaptured: number;
  /** Share of reachable demand nobody serves yet. */
  unmetShare: number;
  rentRatio: number;
  unitSqft: number;
  leasedSqft: number;
  needsApproval: boolean;
}

/** Five inputs, each scaled 0 to 1 and weighted. They add up to the fit score. */
export function scoreFit(
  { fit }: Assumptions,
  settings: UseAssumptions,
  inputs: FitInputs,
): FitComponent[] {
  const { paybackMonths, unmetCaptured, unmetShare, rentRatio, leasedSqft } = inputs;
  const parts: Record<FitComponentId, { raw: number; scaled: number }> = {
    economics: {
      raw: paybackMonths ?? Number.POSITIVE_INFINITY,
      scaled:
        paybackMonths === null ? 0 : scale(paybackMonths, fit.payback.worst, fit.payback.best),
    },
    "unmet-spend": {
      raw: unmetCaptured,
      scaled: scaleLog(unmetCaptured, fit.unmetSpend.from, fit.unmetSpend.to),
    },
    "rent-health": { raw: rentRatio, scaled: rentHealth(rentRatio, settings.rentRatio, fit.rent) },
    competition: {
      raw: unmetShare,
      scaled: scale(unmetShare, fit.unmetShare.from, fit.unmetShare.to),
    },
    "space-fit": { raw: leasedSqft, scaled: spaceFit(inputs, settings.size, fit.space) },
  };
  return FIT_COMPONENT_IDS.map((id) => ({
    id,
    ...parts[id],
    weight: fit.weights[id],
    points: parts[id].scaled * fit.weights[id] * 100,
  }));
}

/** Falls from full points at the bottom of the healthy range, through its top, to none well above it. */
function rentHealth(
  rentRatio: number,
  healthy: UseAssumptions["rentRatio"],
  { atCeiling, zeroAt }: Assumptions["fit"]["rent"],
): number {
  if (!Number.isFinite(rentRatio)) return 0;
  return rentRatio <= healthy.high
    ? atCeiling + (1 - atCeiling) * scale(rentRatio, healthy.high, healthy.low)
    : atCeiling * scale(rentRatio, healthy.high * zeroAt, healthy.high);
}

/** Full points at the ideal size, fewer toward the smallest or largest, fewer again for part of a unit. */
function spaceFit(
  { unitSqft, leasedSqft, needsApproval }: FitInputs,
  size: UseAssumptions["size"],
  { atEdge, needsApproval: approvalFactor }: Assumptions["fit"]["space"],
): number {
  if (unitSqft < size.min) return 0;
  const edge = unitSqft < size.ideal ? size.min : size.max;
  const bySize =
    leasedSqft < unitSqft
      ? atEdge * (leasedSqft / unitSqft)
      : atEdge + (1 - atEdge) * scaleLog(unitSqft, edge, size.ideal);
  return needsApproval ? bySize * approvalFactor : bySize;
}
