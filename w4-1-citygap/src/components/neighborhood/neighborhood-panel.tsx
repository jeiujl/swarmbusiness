"use client";

import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import type { Neighborhood } from "@/lib/types";

export function NeighborhoodPanel({
  model,
  neighborhood,
}: {
  model: CityModel;
  neighborhood: Neighborhood;
}) {
  const result = model.neighborhoods[neighborhood.id];
  return (
    <section className="p-5">
      <h2 className="text-heading">{neighborhood.name}</h2>
      <p className="mt-1 text-ink-2">
        Opportunity <span className="figure">{format.score(result.score.total)}</span>
      </p>
    </section>
  );
}
