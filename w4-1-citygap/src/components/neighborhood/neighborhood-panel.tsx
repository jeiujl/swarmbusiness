"use client";

import { useMemo } from "react";
import type { CityModel } from "@/lib/engine";
import type { Neighborhood } from "@/lib/types";
import { MissingTypes } from "./missing-types";
import { NeighborhoodHeader } from "./neighborhood-header";
import { Residents } from "./residents";
import { Spending } from "./spending";
import { StorefrontList } from "./storefront-list";
import { storefrontsIn } from "./storefronts";

/** What a neighborhood is short of, where it could go, and who would shop there. */
export function NeighborhoodPanel({
  model,
  neighborhood,
}: {
  model: CityModel;
  neighborhood: Neighborhood;
}) {
  const result = model.neighborhoods[neighborhood.id];
  const storefronts = useMemo(() => storefrontsIn(model, neighborhood.id), [model, neighborhood.id]);
  return (
    <article className="@container">
      <NeighborhoodHeader model={model} neighborhood={neighborhood} />
      <Spending model={model} result={result} />
      <MissingTypes missing={result.missing} storefronts={storefronts} />
      <StorefrontList storefronts={storefronts} />
      <Residents model={model} neighborhood={neighborhood} />
    </article>
  );
}
