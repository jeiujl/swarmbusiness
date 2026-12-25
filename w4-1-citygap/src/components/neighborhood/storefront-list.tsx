"use client";

import { ChevronRight } from "lucide-react";
import { Figures, PanelSection, UseIcon } from "@/components/ui";
import { USES } from "@/lib/catalog";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import type { VacancySimulation } from "@/lib/types";
import type { Storefront } from "./storefronts";

export function StorefrontList({ storefronts }: { storefronts: Storefront[] }) {
  const selectVacancy = useUiStore((state) => state.selectVacancy);
  return (
    <PanelSection
      title="Vacant storefronts"
      aside={
        storefronts.length > 1 ? <p className="text-caption text-ink-3">Best first</p> : null
      }
    >
      {storefronts.length > 0 ? (
        <ul className="-mx-4 mt-2 border-t @lg:-mx-5">
          {storefronts.map(({ vacancy, simulation }) => (
            <li key={vacancy.id} className="border-b border-rule-soft">
              <button
                type="button"
                onClick={() => selectVacancy(vacancy.id, vacancy.neighborhoodId)}
                className="flex w-full items-center gap-3 px-4 py-2.5 text-left transition-colors duration-100 hover:bg-hover @lg:px-5"
              >
                <span className="grid min-w-0 flex-1 gap-x-4 gap-y-0.5 @min-[24.5rem]:grid-cols-2">
                  <span>
                    <span className="block text-body font-medium">
                      {vacancy.unit ? `${vacancy.address}, ${vacancy.unit}` : vacancy.address}
                    </span>
                    <span className="block text-caption text-ink-2">
                      <Figures>
                        {`${format.sqft(vacancy.sqft)} at ${format.moneyPsf(vacancy.askingRentPsf)}`}
                      </Figures>
                    </span>
                  </span>
                  <Answer simulation={simulation} />
                </span>
                <ChevronRight size={15} aria-hidden="true" className="shrink-0 text-ink-3" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1 text-body text-ink-2">
          There is no vacant storefront here. The open squares on the map show the closest ones.
        </p>
      )}
    </PanelSection>
  );
}

function Answer({ simulation: { uses, winner } }: { simulation: VacancySimulation }) {
  const [best] = uses;
  if (winner === null) {
    const rent = Math.floor(best.uplift.supportableRentPsf);
    return (
      <span className="text-caption text-ink-2">
        <span className="block text-body">Nothing works at this rent</span>
        {rent > 0 ? (
          <Figures>{`${USES[best.use].label} could pay ${format.moneyExact(rent)}`}</Figures>
        ) : null}
      </span>
    );
  }
  return (
    <span>
      <span className="flex items-center gap-2 text-body">
        <UseIcon use={winner} size={15} className="text-signal-ink" />
        {USES[winner].label}
      </span>
      <span className="block text-caption text-ink-2">
        <Figures>{`${format.moneyRange(best.revenue.low, best.revenue.high)} a year`}</Figures>
      </span>
    </span>
  );
}
