"use client";

import { ScoreParts } from "@/components/charts";
import { StepDetail } from "@/components/explain";
import { Disclosure, PanelHeader } from "@/components/ui";
import { explainScore, SCORE_LABELS, type CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import type { Neighborhood } from "@/lib/types";

/** The place, where it ranks, and what its opportunity score is made of. */
export function NeighborhoodHeader({
  model,
  neighborhood,
}: {
  model: CityModel;
  neighborhood: Neighborhood;
}) {
  const selectNeighborhood = useUiStore((state) => state.selectNeighborhood);
  const { rank, score } = model.neighborhoods[neighborhood.id];
  return (
    <>
      <PanelHeader
        title={neighborhood.name}
        closeLabel="Close neighborhood"
        onClose={() => selectNeighborhood(null)}
      />
      <div className="px-4 pb-4 @lg:px-5">
        <p className="text-body text-ink-2">
          {neighborhood.district}, {format.ordinal(rank)} of {format.integer(model.ranking.length)} for
          opportunity
        </p>
        {neighborhood.character ? <p className="mt-2 text-body">{neighborhood.character}</p> : null}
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
              parts={score.components.map(({ id, points, weight }) => ({
                id,
                label: SCORE_LABELS[id],
                points,
                outOf: weight * 100,
              }))}
            />
          </div>
          <Disclosure title="How the score was calculated" className="mt-3 border-b-0">
            {explainScore(model, neighborhood.id).map((step) => (
              <StepDetail key={step.id} step={step} />
            ))}
          </Disclosure>
        </section>
      </div>
    </>
  );
}
