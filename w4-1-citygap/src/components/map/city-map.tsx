"use client";

import { useEffect, useMemo, useState } from "react";
import { loadBasemap } from "@/lib/data";
import type { CityModel } from "@/lib/engine";
import { boundaryPath, type Basemap } from "@/lib/geo";
import { useUiStore } from "@/lib/state";

/** The drafted map sheet. */
export function CityMap({ model }: { model: CityModel }) {
  const [basemap, setBasemap] = useState<Basemap | null>(null);
  const neighborhoodId = useUiStore((state) => state.neighborhoodId);
  const selectNeighborhood = useUiStore((state) => state.selectNeighborhood);
  const selectVacancy = useUiStore((state) => state.selectVacancy);
  useEffect(() => {
    let current = true;
    void loadBasemap().then((loaded) => current && setBasemap(loaded.basemap));
    return () => {
      current = false;
    };
  }, []);
  const areas = useMemo(
    () =>
      model.dataset.neighborhoods.map((area) => ({
        id: area.id,
        name: area.name,
        d: boundaryPath(model.geometry[area.id], model.projection),
        step: Math.min(5, 1 + Math.floor(model.neighborhoods[area.id].score.total / 20)),
      })),
    [model],
  );
  const [x0, y0, x1, y1] = basemap?.frame ?? [-860, -480, 980, 560];
  return (
    <svg viewBox={`${x0} ${y0} ${x1 - x0} ${y1 - y0}`} className="absolute inset-0 size-full">
      {areas.map((area) => (
        <path
          key={area.id}
          d={area.d}
          fill={`var(--heat-${area.step})`}
          stroke="var(--ink)"
          strokeWidth={area.id === neighborhoodId ? 3 : 0.6}
          onClick={() => selectNeighborhood(area.id)}
        >
          <title>{area.name}</title>
        </path>
      ))}
      {basemap ? (
        <g pointerEvents="none">
          <path d={basemap.lake} fill="var(--lake)" />
          <path d={basemap.shoreline} fill="none" stroke="var(--ink)" />
        </g>
      ) : null}
      {model.dataset.vacancies.map((vacancy) => {
        const [u, v] = model.projection.toMap([vacancy.lng, vacancy.lat]);
        return (
          <rect
            key={vacancy.id}
            x={u - 3}
            y={v - 3}
            width={6}
            height={6}
            fill="var(--paper)"
            stroke="var(--signal)"
            strokeWidth={1.5}
            onClick={() => selectVacancy(vacancy.id, vacancy.neighborhoodId)}
          >
            <title>{vacancy.address}</title>
          </rect>
        );
      })}
    </svg>
  );
}
