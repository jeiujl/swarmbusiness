"use client";

import { NeighborhoodPanel } from "@/components/neighborhood/neighborhood-panel";
import { CityMap } from "@/components/map/city-map";
import { VacancyPanel } from "@/components/vacancy/vacancy-panel";
import { useCityModel, useDataStore, useSelection } from "@/lib/state";

/** The map studio: controls on the left, the sheet in the middle, what you selected on the right. */
export function Studio() {
  const model = useCityModel();
  const error = useDataStore((state) => state.error);
  const { neighborhood, vacancy } = useSelection();
  if (error) return <p className="p-6 text-danger">{error}</p>;
  return (
    <div className="flex min-h-0 flex-1">
      <h1 className="sr-only">City map</h1>
      <div className="relative min-w-0 flex-1 bg-lake">{model ? <CityMap model={model} /> : null}</div>
      <aside className="scroll-quiet w-105 shrink-0 overflow-y-auto border-l bg-paper">
        {model && vacancy ? (
          <VacancyPanel key={vacancy.id} model={model} vacancy={vacancy} />
        ) : model && neighborhood ? (
          <NeighborhoodPanel key={neighborhood.id} model={model} neighborhood={neighborhood} />
        ) : null}
      </aside>
    </div>
  );
}
