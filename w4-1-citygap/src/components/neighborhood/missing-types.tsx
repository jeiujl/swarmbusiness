"use client";

import { PanelSection, UseIcon } from "@/components/ui";
import { USES } from "@/lib/catalog";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import type { MissingBusiness, UseId, Vacancy } from "@/lib/types";
import { bestStorefrontFor, type Storefront } from "./storefronts";

/** What this place is short of, why, and which vacant storefront could take it. */
export function MissingTypes({
  missing,
  storefronts,
}: {
  missing: MissingBusiness[];
  storefronts: Storefront[];
}) {
  return (
    <PanelSection
      title="Missing here"
      aside={
        missing.length > 0 ? <p className="text-caption text-ink-3">Winnable a year</p> : null
      }
    >
      {missing.length > 0 ? (
        <ol>
          {missing.map(({ use, recoverable, reason }) => (
            <li key={use} className="border-b border-rule-soft py-3 last:border-0 last:pb-0">
              <div className="flex items-center gap-2.5">
                <UseIcon use={use} size={17} />
                <h4 className="flex-1 text-body font-medium">{USES[use].label}</h4>
                <span className="figure text-body">{format.money(recoverable)}</span>
              </div>
              <p className="mt-0.5 pl-6.75 text-body text-ink-2">
                {reason} <Place use={use} vacancy={bestStorefrontFor(use, storefronts)} />
              </p>
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-1 text-body text-ink-2">
          No business type we test has enough spending left over here to fill even its smallest store.
          Pick a neighborhood in a stronger colour on the map.
        </p>
      )}
    </PanelSection>
  );
}

function Place({ use, vacancy }: { use: UseId; vacancy: Vacancy | null }) {
  const selectVacancy = useUiStore((state) => state.selectVacancy);
  const setActiveUse = useUiStore((state) => state.setActiveUse);
  if (!vacancy) return null;
  return (
    <button
      type="button"
      onClick={() => {
        selectVacancy(vacancy.id, vacancy.neighborhoodId);
        setActiveUse(use);
      }}
      className="rounded-xs text-left font-medium text-ink underline decoration-rule-strong underline-offset-3 hover:decoration-ink"
    >
      Try it at {vacancy.address}
    </button>
  );
}
