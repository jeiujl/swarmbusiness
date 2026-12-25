import { useMemo } from "react";
import { SplitBar } from "@/components/charts";
import { PanelSection } from "@/components/ui";
import { typicalNeighborhood, type CityModel, type ProfileMeasure } from "@/lib/engine";
import * as format from "@/lib/format";
import type { AgeMix, Neighborhood } from "@/lib/types";

const share = (value: number) => format.percent(value);

const MEASURES: { id: ProfileMeasure; label: string; show: (value: number) => string }[] = [
  { id: "population", label: "People", show: format.integer },
  { id: "households", label: "Households", show: format.integer },
  { id: "householdSize", label: "People per household", show: (value) => format.quantity(value, "score") },
  { id: "medianHouseholdIncome", label: "Median household income", show: format.moneyExact },
  { id: "renterShare", label: "Households that rent", show: share },
  { id: "onePersonShare", label: "People living alone, share of households", show: share },
  { id: "daytimeWorkers", label: "People who work here", show: format.integer },
  { id: "transitScore", label: "Transit score, out of 100", show: format.score },
  { id: "growthRate", label: "Growth in five years", show: (value) => format.percentChange(value) },
];

const AGES: { id: keyof AgeMix; label: string; color: string }[] = [
  { id: "under15", label: "Under 15", color: "var(--tone-1)" },
  { id: "youth15to24", label: "15 to 24", color: "var(--tone-2)" },
  { id: "adult25to44", label: "25 to 44", color: "var(--tone-3)" },
  { id: "adult45to64", label: "45 to 64", color: "var(--tone-4)" },
  { id: "senior65plus", label: "65 and over", color: "var(--tone-5)" },
];

/** Who lives here, next to the middle neighborhood of the city. */
export function Residents({ model, neighborhood }: { model: CityModel; neighborhood: Neighborhood }) {
  const { neighborhoods } = model.dataset;
  const typical = useMemo(() => typicalNeighborhood(neighborhoods), [neighborhoods]);
  return (
    <PanelSection title="Who lives here">
      <table className="mt-1 w-full text-body">
        <thead>
          <tr className="border-b border-rule-strong text-micro text-ink-3">
            <td />
            <th scope="col" className="pb-1 pl-3 text-right font-normal">
              Here
            </th>
            <th scope="col" className="pb-1 pl-4 text-right font-normal">
              Typical
            </th>
          </tr>
        </thead>
        <tbody>
          {MEASURES.map(({ id, label, show }) => {
            const here = neighborhood[id];
            const middle = typical[id];
            if (here === undefined || middle === null) return null;
            return (
              <tr key={id} className="border-b border-rule-soft">
                <th scope="row" className="py-1 text-left font-normal text-ink-2">
                  {label}
                </th>
                <td className="figure py-1 pl-3 text-right">{show(here)}</td>
                <td className="figure py-1 pl-4 text-right text-ink-3">{show(middle)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="mt-2 text-caption text-ink-3">
        Typical is the middle value of {format.plural(neighborhoods.length, "neighborhood")}.
      </p>
      <h4 className="mt-5 mb-2 text-body font-semibold">Ages</h4>
      <SplitBar
        parts={AGES.map(({ id, ...age }) => ({ id, ...age, value: neighborhood.ageMix[id] }))}
      />
    </PanelSection>
  );
}
