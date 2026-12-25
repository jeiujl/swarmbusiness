"use client";

import { useMemo, useRef } from "react";
import { moveTo } from "@/components/ui";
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
  const list = useRef<HTMLDivElement>(null);
  const result = model.neighborhoods[neighborhood.id];
  const storefronts = useMemo(() => storefrontsIn(model, neighborhood.id), [model, neighborhood.id]);
  return (
    <article className="@container">
      <NeighborhoodHeader
        model={model}
        neighborhood={neighborhood}
        onShowStorefronts={() => moveTo(list.current)}
      />
      <Spending model={model} result={result} />
      <MissingTypes missing={result.missing} storefronts={storefronts} />
      <div ref={list} tabIndex={-1} className="scroll-mt-12 outline-none">
        <StorefrontList model={model} storefronts={storefronts} />
      </div>
      <Residents model={model} neighborhood={neighborhood} />
    </article>
  );
}
