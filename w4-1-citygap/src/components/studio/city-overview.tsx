"use client";

import { useHoverStore } from "@/components/map/hover-store";
import { PLOT, SWATCH } from "@/components/charts/plot";
import { Button, CategoryMark, cn } from "@/components/ui";
import { CATEGORIES, USES } from "@/lib/catalog";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import { CATEGORY_IDS, type CategoryId } from "@/lib/types";
import { featuredStorefront } from "./featured-storefront";

const RANKED = 10;

/** What the whole city is missing, for when nothing is selected. */
export function CityOverview({ model }: { model: CityModel }) {
  const { summary, dataset } = model;
  return (
    <div className="px-5 pt-5 pb-8 max-md:pt-1">
      <h2 className="text-heading">
        Local shops could win {format.money(summary.recoverable)} more a year
      </h2>
      <p className="mt-2 text-ink-2">
        People in {dataset.city}’s {format.plural(dataset.neighborhoods.length, "neighborhood")}{" "}
        spend {format.money(summary.demand)} a year on groceries, meals, care and other local
        services. This is where it goes.
      </p>
      <SpendingBar summary={summary} />
      <FeaturedStorefront model={model} />
      <WinnableByCategory model={model} />
      <StrongestNeighborhoods model={model} />
    </div>
  );
}

/** Demand as an outline, what shops nearby win in ink, what a new shop could win in vermilion. */
function SpendingBar({ summary }: { summary: CityModel["summary"] }) {
  const { demand, captured, recoverable, gap } = summary;
  const share = (value: number) => `${(demand > 0 ? value / demand : 0) * 100}%`;
  return (
    <div className="mt-4">
      <div aria-hidden="true" className={cn("flex h-5 border border-ink", PLOT)}>
        <div className="bg-ink" style={{ width: share(captured) }} />
        <div className="border-l-2 border-paper bg-signal" style={{ width: share(recoverable) }} />
      </div>
      <dl className="mt-2">
        <SpendingRow swatch="bg-ink" label="Won by shops nearby" value={captured} />
        <SpendingRow swatch="bg-signal" label="Winnable by new shops" value={recoverable} />
        <SpendingRow swatch="" label="Spent elsewhere either way" value={gap - recoverable} />
      </dl>
    </div>
  );
}

function SpendingRow({ swatch, label, value }: { swatch: string; label: string; value: number }) {
  return (
    <div className="flex min-h-6 items-center gap-2">
      <span aria-hidden="true" className={cn("size-2.5 border border-ink", swatch, SWATCH)} />
      <dt className="text-ink-2">{label}</dt>
      <dd className="figure ml-auto">{format.money(value)}</dd>
    </div>
  );
}

/** One storefront that shows what the product does. */
function FeaturedStorefront({ model }: { model: CityModel }) {
  const selectVacancy = useUiStore((state) => state.selectVacancy);
  const vacancy = featuredStorefront(model);
  if (!vacancy) return null;
  const area = model.neighborhoodById.get(vacancy.neighborhoodId);
  return (
    <div className="mt-5 border-y py-4">
      <h3 className="text-title">Test a vacant storefront</h3>
      <p className="mt-1 text-ink-2">
        See which business type fits {format.sqft(vacancy.sqft)}
        {area ? ` in ${area.name}` : ""}, and what it could sell.
      </p>
      <Button
        variant="primary"
        className="mt-3 w-full"
        onClick={() => selectVacancy(vacancy.id, vacancy.neighborhoodId)}
      >
        Open {vacancy.address}
      </Button>
    </div>
  );
}

/** Winnable spending by category. Choosing one colors the map by it. */
function WinnableByCategory({ model }: { model: CityModel }) {
  const shown = useUiStore((state) =>
    state.metric === "opportunity" ? state.metricCategory : "all",
  );
  const setMetric = useUiStore((state) => state.setMetric);
  const setMetricCategory = useUiStore((state) => state.setMetricCategory);
  const { byCategory } = model.summary;
  const rows = [...CATEGORY_IDS].sort(
    (a, b) => byCategory[b].recoverable - byCategory[a].recoverable,
  );
  const most = Math.max(1, byCategory[rows[0]].recoverable);

  function choose(category: CategoryId) {
    setMetric("opportunity");
    setMetricCategory(category === shown ? "all" : category);
  }

  return (
    <section className="mt-6">
      <h3 className="text-title">What the winnable spending is for</h3>
      <p className="mt-0.5 text-caption text-ink-2">Choose one to see where it is missing.</p>
      <ul className="-mx-1.5 mt-2">
        {rows.map((category) => (
          <li key={category}>
            <button
              type="button"
              aria-pressed={category === shown}
              onClick={() => choose(category)}
              className="grid min-h-8 w-full grid-cols-[1rem_7.25rem_1fr_3.25rem] items-center gap-2 rounded-sm px-1.5 text-left transition-colors duration-100 hover:bg-hover aria-pressed:bg-pressed pointer-coarse:min-h-11"
            >
              <CategoryMark category={category} size={10} />
              <span className="truncate">{CATEGORIES[category].shortLabel}</span>
              <span aria-hidden="true">
                <span
                  className="block h-2 bg-signal forced-color-adjust-none"
                  style={{ width: `${(byCategory[category].recoverable / most) * 100}%` }}
                />
              </span>
              <span className="figure text-right">
                {format.money(byCategory[category].recoverable)}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The head of the ranking, each with what it lacks most. */
function StrongestNeighborhoods({ model }: { model: CityModel }) {
  const selectNeighborhood = useUiStore((state) => state.selectNeighborhood);
  const setTarget = useHoverStore((state) => state.setTarget);
  return (
    <section className="mt-6">
      <h3 className="text-title">Strongest neighborhoods</h3>
      <p className="mt-0.5 text-caption text-ink-2">By opportunity score, out of 100.</p>
      <ol className="-mx-1.5 mt-2" onPointerLeave={() => setTarget(null)}>
        {model.ranking.slice(0, RANKED).map((id, index) => {
          const { score, missing } = model.neighborhoods[id];
          return (
            <li key={id} className="border-b last:border-b-0">
              <button
                type="button"
                onClick={() => {
                  setTarget(null);
                  selectNeighborhood(id);
                }}
                onPointerEnter={() => setTarget({ kind: "neighborhood", id })}
                className="grid min-h-11 w-full grid-cols-[1.25rem_1fr_auto] items-baseline gap-x-2 rounded-sm px-1.5 py-1.5 text-left transition-colors duration-100 hover:bg-hover"
              >
                <span className="figure text-caption text-ink-3">{index + 1}</span>
                <span className="font-medium">{model.neighborhoodById.get(id)?.name}</span>
                <span className="figure text-lead font-medium">{format.score(score.total)}</span>
                {missing.length > 0 ? (
                  <span className="col-start-2 text-caption text-ink-2">
                    Room for {format.list(missing.slice(0, 2).map(({ use }) => USES[use].phrase))}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
