"use client";

import { PanelSection } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import { useSimulation, useUiStore } from "@/lib/state";
import type { Vacancy } from "@/lib/types";
import { Calculation } from "./calculation";
import { ComparisonTable } from "./comparison-table";
import { Focus } from "./focus";
import { RentThatWorks } from "./rent-that-works";
import { StorefrontHeader } from "./storefront-header";
import { UnitNotes } from "./unit-notes";
import { Verdict } from "./verdict";

/** "Open a business here": the answer for one vacant storefront, then the evidence for it. */
export function VacancyPanel({ model, vacancy }: { model: CityModel; vacancy: Vacancy }) {
  const simulation = useSimulation(vacancy.id);
  const activeUse = useUiStore((state) => state.activeUse);
  const setActiveUse = useUiStore((state) => state.setActiveUse);
  if (!simulation) return null;
  const { uses, winner, verdict } = simulation;
  const result = uses.find(({ use }) => use === activeUse) ?? uses[0];
  return (
    <article className="@container">
      <StorefrontHeader model={model} vacancy={vacancy} />
      <Verdict {...verdict} />
      {winner === null ? <RentThatWorks model={model} vacancy={vacancy} uses={uses} /> : null}
      <PanelSection
        title="Open a business here"
        aside={<p className="text-caption text-ink-3">Select a row for its details and map</p>}
      >
        <ComparisonTable uses={uses} winner={winner} active={result.use} onSelect={setActiveUse} />
        <UnitNotes vacancy={vacancy} />
      </PanelSection>
      <Focus model={model} vacancy={vacancy} result={result} />
      {result.viability === "blocked" ? null : (
        <Calculation model={model} vacancy={vacancy} result={result} />
      )}
    </article>
  );
}
