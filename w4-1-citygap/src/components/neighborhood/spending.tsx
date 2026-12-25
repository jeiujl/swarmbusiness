"use client";

import { useState } from "react";
import { DemandSupplyChart } from "@/components/charts";
import { ExplainSteps } from "@/components/explain";
import { CATEGORIES, USES } from "@/lib/catalog";
import { explainCategory, type CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { CATEGORY_IDS, type CategoryId, type NeighborhoodModel } from "@/lib/types";

const NAMED = 3;

/** What people here spend, what stays, and what a new shop could win, for every category. */
export function Spending({ model, result }: { model: CityModel; result: NeighborhoodModel }) {
  const [open, setOpen] = useState<CategoryId | null>(null);
  const { totals, missing, categories } = result;
  const rows = CATEGORY_IDS.map((id) => categories[id])
    .sort((a, b) => b.recoverable - a.recoverable || b.demand - a.demand)
    .map((row) => ({
      category: row.category,
      label: CATEGORIES[row.category].shortLabel,
      demand: row.demand,
      captured: row.captured,
      winnable: row.recoverable,
      leakage: row.leakage,
      full: row.status === "saturated",
    }));
  return (
    <section aria-label="Spending" className="border-t px-4 pt-4 pb-6 @lg:px-5">
      <h3 className="text-heading">
        {missing.length > 0
          ? `Room for ${format.list(missing.slice(0, NAMED).map(({ use }) => USES[use].phrase))}.`
          : "Shops here already cover what people spend close to home."}
      </h3>
      <p className="mt-2 text-body text-ink-2">
        People here spend <Strong>{format.money(totals.demand)}</Strong> a year on these seven kinds
        of shops. <Strong>{format.percent(totals.leakage)}</Strong> of it leaves the neighborhood
        {totals.recoverable > 0 ? (
          <>
            , and new shops here could win <Strong>{format.money(totals.recoverable)}</Strong> of that
          </>
        ) : null}
        .
      </p>
      <DemandSupplyChart
        rows={rows}
        open={open}
        onToggle={(category) => setOpen(category === open ? null : category)}
        renderDetail={(category) => (
          <ExplainSteps steps={explainCategory(model, result.id, category)} />
        )}
      />
    </section>
  );
}

function Strong({ children }: { children: string }) {
  return <span className="font-medium text-ink">{children}</span>;
}
