"use client";

import { useMemo } from "react";
import { ExplainSteps } from "@/components/explain";
import { PanelSection } from "@/components/ui";
import { USES } from "@/lib/catalog";
import { explainUse, type CityModel } from "@/lib/engine";
import type { UseSimulation, Vacancy } from "@/lib/types";

/** Every step behind the figures for one business type, ready to be redone by hand. */
export function Calculation({
  model,
  vacancy,
  result,
}: {
  model: CityModel;
  vacancy: Vacancy;
  result: UseSimulation;
}) {
  const steps = useMemo(() => explainUse(model, vacancy, result), [model, vacancy, result]);
  return (
    <PanelSection title="How this was calculated">
      <p className="mt-1 mb-2 text-body text-ink-2">
        The steps for {USES[result.use].phrase}, with every input. Figures are rounded for reading, so a
        sum redone by hand can differ in the last digits.
      </p>
      <ExplainSteps key={result.use} steps={steps} />
    </PanelSection>
  );
}
