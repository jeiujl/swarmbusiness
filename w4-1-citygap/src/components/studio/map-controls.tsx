"use client";

import { useId, type ReactNode } from "react";
import {
  buildChoropleth,
  classRange,
  METRIC_IDS,
  METRICS,
  type MetricCategory,
} from "@/components/map/choropleth";
import { useHoverStore } from "@/components/map/hover-store";
import { CategoryMark, Checkbox, Select } from "@/components/ui";
import { CATEGORIES } from "@/lib/catalog";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { TORONTO_PROJECTION } from "@/lib/geo";
import { useUiStore } from "@/lib/state";
import { CATEGORY_IDS } from "@/lib/types";
import { OpenSquare } from "./place-search";

/** What the colours mean: the four measures, the spending category and the legend. */
export function ColourControls({ model }: { model: CityModel }) {
  const name = useId();
  const metric = useUiStore((state) => state.metric);
  const category = useUiStore((state) => state.metricCategory);
  const setMetric = useUiStore((state) => state.setMetric);
  const setMetricCategory = useUiStore((state) => state.setMetricCategory);
  const { byCategory, hint } = METRICS[metric];
  return (
    <section>
      <fieldset>
        <legend className="font-serif text-title font-semibold">Colour the map by</legend>
        <div className="mt-1.5 -ml-1.5">
          {METRIC_IDS.map((id) => (
            <label
              key={id}
              className="flex min-h-7 cursor-pointer items-center gap-2.5 rounded-sm px-1.5 text-ink-2 transition-colors duration-100 hover:bg-hover hover:text-ink has-checked:font-medium has-checked:text-ink pointer-coarse:min-h-11"
            >
              <input
                type="radio"
                name={name}
                checked={id === metric}
                onChange={() => setMetric(id)}
                className="size-3.5 shrink-0 cursor-pointer appearance-none rounded-full border border-rule-strong bg-raised checked:border-4 checked:border-ink"
              />
              {METRICS[id].label}
            </label>
          ))}
        </div>
      </fieldset>
      {byCategory ? (
        <Select
          label="Spending category"
          hideLabel
          value={category}
          onChange={(event) => setMetricCategory(event.target.value as MetricCategory)}
          className="mt-2"
        >
          <option value="all">All spending</option>
          {CATEGORY_IDS.map((id) => (
            <option key={id} value={id}>
              {CATEGORIES[id].label}
            </option>
          ))}
        </Select>
      ) : null}
      <Legend model={model} />
      <p className="mt-2 text-caption text-ink-2">{hint}</p>
    </section>
  );
}

/** The classes on the map with their real ranges. Pointing at a row picks out its neighborhoods. */
function Legend({ model }: { model: CityModel }) {
  const metric = useUiStore((state) => state.metric);
  const category = useUiStore((state) => state.metricCategory);
  const setLegend = useHoverStore((state) => state.setLegend);
  const { classes, full, ramp } = buildChoropleth(model, metric, category);
  return (
    <ul
      aria-label="Legend"
      className="mt-3 border-l border-rule-strong"
      onPointerLeave={() => setLegend(null)}
    >
      {classes.toReversed().map((item) => (
        <LegendRow
          key={item.step}
          colour={`var(--${ramp}-${item.step})`}
          label={<span className="figure">{classRange(metric, item)}</span>}
          count={item.areaIds.length}
          onEnter={() => setLegend(item.step)}
        />
      ))}
      {full.length > 0 ? (
        <LegendRow
          colour="var(--sage)"
          label="Enough shops already"
          count={full.length}
          onEnter={() => setLegend("full")}
        />
      ) : null}
    </ul>
  );
}

function LegendRow({
  colour,
  label,
  count,
  onEnter,
}: {
  colour: string;
  label: ReactNode;
  count: number;
  onEnter: () => void;
}) {
  return (
    <li
      onPointerEnter={onEnter}
      title={format.plural(count, "neighborhood")}
      className="flex h-6 items-stretch gap-2.5 text-caption transition-colors duration-100 hover:bg-hover"
    >
      <span
        aria-hidden="true"
        className="w-8 border-r border-b border-rule-strong"
        style={{ backgroundColor: colour }}
      />
      <span className="self-center">{label}</span>
      <span className="figure ml-auto self-center pr-1 text-ink-3">{format.integer(count)}</span>
    </li>
  );
}

/** What is drawn on top of the colours. */
export function LayerControls({ model }: { model: CityModel }) {
  const layers = useUiStore((state) => state.layers);
  const setLayer = useUiStore((state) => state.setLayer);
  const visibleCategories = useUiStore((state) => state.visibleCategories);
  const toggleCategory = useUiStore((state) => state.toggleCategory);
  const { businesses, vacancies } = model.dataset;
  const drawn = model.projection === TORONTO_PROJECTION;
  return (
    <fieldset>
      <legend className="font-serif text-title font-semibold">Show on the map</legend>
      <div className="mt-1.5">
        <Layer
          checked={layers.vacancies}
          onChange={(on) => setLayer("vacancies", on)}
          mark={<OpenSquare size={14} />}
          label="Vacant storefronts"
          count={vacancies.length}
        />
        <Layer
          checked={layers.businesses}
          onChange={(on) => setLayer("businesses", on)}
          label="Existing businesses"
          count={businesses.length}
        />
        {layers.businesses ? (
          <div role="group" aria-label="Kinds of business" className="mb-1 ml-2 border-l pl-3.5">
            {CATEGORY_IDS.map((id) => (
              <Layer
                key={id}
                checked={visibleCategories.includes(id)}
                onChange={() => toggleCategory(id)}
                mark={<CategoryMark category={id} size={10} />}
                label={CATEGORIES[id].shortLabel}
                count={businesses.filter((business) => business.category === id).length}
              />
            ))}
          </div>
        ) : null}
        {drawn ? (
          <>
            <Layer
              checked={layers.transit}
              onChange={(on) => setLayer("transit", on)}
              label="Subway and light rail"
            />
            <Layer
              checked={layers.contours}
              onChange={(on) => setLayer("contours", on)}
              label="Contour lines"
            />
          </>
        ) : null}
      </div>
    </fieldset>
  );
}

function Layer({
  checked,
  onChange,
  mark,
  label,
  count,
}: {
  checked: boolean;
  onChange: (on: boolean) => void;
  mark?: ReactNode;
  label: string;
  count?: number;
}) {
  return (
    <Checkbox checked={checked} onChange={onChange}>
      {mark}
      {label}
      {count === undefined ? null : (
        <span className="figure ml-auto pr-1 text-caption text-ink-3">{format.integer(count)}</span>
      )}
    </Checkbox>
  );
}
