import { RentLadder } from "@/components/charts";
import { PanelSection } from "@/components/ui";
import { USES } from "@/lib/catalog";
import * as format from "@/lib/format";
import type { UseSimulation, Vacancy } from "@/lib/types";

/** When no business type can pay the asking rent: what each could pay instead. */
export function RentThatWorks({ vacancy, uses }: { vacancy: Vacancy; uses: UseSimulation[] }) {
  const payers = uses.filter(
    (result) => result.viability === "weak" && result.uplift.supportableRentPsf >= 1,
  );
  if (payers.length === 0) return null;
  return (
    <PanelSection title="What rent would work">
      <p className="mt-1 mb-4 text-body text-ink-2">
        The most each business type could pay, net per square foot, before{" "}
        {format.moneyPsf(vacancy.additionalRentPsf)} in additional rent.
      </p>
      <RentLadder
        askingPsf={vacancy.askingRentPsf}
        rungs={payers.map(({ use, uplift }) => ({
          use,
          label: USES[use].label,
          rentPsf: uplift.supportableRentPsf,
        }))}
      />
    </PanelSection>
  );
}
