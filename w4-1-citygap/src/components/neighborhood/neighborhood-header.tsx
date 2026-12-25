"use client";

import { ScoreParts } from "@/components/charts";
import { StepDetail } from "@/components/explain";
import { StorefrontMark } from "@/components/map/storefront-mark";
import { Disclosure, PanelHeader, TextButton } from "@/components/ui";
import { explainScore, SCORE_LABELS, type CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import type { Neighborhood, NeighborhoodModel } from "@/lib/types";

/** The place, where it ranks, and what its opportunity score is made of. */
export function NeighborhoodHeader({
  model,
  neighborhood,
  onShowStorefronts,
}: {
  model: CityModel;
  neighborhood: Neighborhood;
  onShowStorefronts: () => void;
}) {
  const selectNeighborhood = useUiStore((state) => state.selectNeighborhood);
  const result = model.neighborhoods[neighborhood.id];
  return (
    <>
      <PanelHeader
        title={neighborhood.name}
        closeLabel="Close neighborhood"
        onClose={() => selectNeighborhood(null)}
      />
      <div className="px-4 pb-4 @lg:px-5">
        <p className="text-body text-ink-2">
          {neighborhood.district}, {format.ordinal(result.rank)} of{" "}
          {format.integer(model.ranking.length)} for opportunity
        </p>
        {neighborhood.character ? <p className="mt-2 text-body">{neighborhood.character}</p> : null}
        {result.vacancyCount > 0 ? (
          <p className="mt-2.5 flex items-center gap-2 text-body">
            <svg viewBox="-6 -6 12 12" width={13} height={13} aria-hidden="true">
              <StorefrontMark />
            </svg>
            <TextButton onClick={onShowStorefronts} className="font-medium">
              {format.plural(result.vacancyCount, "vacant storefront")}
            </TextButton>
          </p>
        ) : null}
        <Score model={model} result={result} />
      </div>
    </>
  );
}

function Score({ model, result: { id, score } }: { model: CityModel; result: NeighborhoodModel }) {
  return (
    <section aria-label="Opportunity score" className="mt-4 border-t border-rule-soft pt-3">
      <div className="grid gap-x-7 gap-y-2 @min-[26rem]:grid-cols-[auto_minmax(0,1fr)]">
        <p className="flex items-baseline gap-2 @min-[26rem]:block">
          <span className="figure block text-hero">{format.score(score.total)}</span>
          <span className="block text-caption text-ink-3">
            opportunity,
            <br className="@max-[26rem]:hidden" /> out of 100
          </span>
        </p>
        <ScoreParts
          tone="signal"
          parts={score.components.map(({ id: part, points, weight }) => ({
            id: part,
            label: SCORE_LABELS[part],
            points,
            outOf: weight * 100,
          }))}
        />
      </div>
      <Disclosure title="How the score was calculated" className="mt-3 border-b-0">
        {explainScore(model, id).map((step) => (
          <StepDetail key={step.id} step={step} />
        ))}
      </Disclosure>
    </section>
  );
}
