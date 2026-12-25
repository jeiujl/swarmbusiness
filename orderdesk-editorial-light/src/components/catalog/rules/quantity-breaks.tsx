"use client";

import { TIER_LABEL, TIERS, type Category } from "@/data/categories";
import { QUANTITY_BREAKS } from "@/data/margin-rules";
import { floorLabel } from "@/lib/floors";
import { moneyWhole } from "@/lib/format";
import type { MarginRule } from "@/lib/types";
import { PAIR, ROW } from "./floor-table";

/** The most a line has to cost before anything comes off, first. */
const BREAKS = [...QUANTITY_BREAKS].sort((a, b) => a.minExtendedCost - b.minExtendedCost);

const points = (off: number) => {
  const n = Number((off * 100).toFixed(1));
  return `${n} ${n === 1 ? "point" : "points"} off`;
};

/** Why a big line gets a lower price than a small one, and how far down it goes. */
export function QuantityBreaks({ category, rule }: { category: Category; rule: MarginRule }) {
  const floored = BREAKS.some(({ pointsOff }) => TIERS.some((tier) => rule.target[tier] - pointsOff < rule.floor[tier]));
  return (
    <section aria-labelledby="breaks" className="mt-10">
      <h2 id="breaks" className="text-heading font-semibold">
        Quantity breaks
      </h2>
      <p className="mt-1.5 max-w-[68ch] text-pretty text-ink-2">
        A line that costs us a lot gets points off its target, so our own price comes down with the size of the order. A
        break never moves the floor{floored ? ", and where the two meet the floor decides" : ""}.
      </p>
      <table role="table" aria-label={`Targets with quantity breaks, ${category.label}`} className="mt-4 block w-full">
        <thead role="rowgroup" className="block pb-1.5 text-small">
          <tr role="row" className={ROW}>
            <th role="columnheader" scope="col" className="truncate pr-3 text-left text-body font-semibold @max-[36rem]:col-span-4 @max-[36rem]:mb-1">
              {category.label}
            </th>
            {TIERS.map((tier) => (
              <th key={tier} role="columnheader" scope="col" className="truncate pl-2 text-left font-medium @max-[36rem]:pr-1.5 @max-[36rem]:pl-0 @max-[36rem]:text-right">
                {TIER_LABEL[tier]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup" className="block">
          {[{ minExtendedCost: 0, pointsOff: 0 }, ...BREAKS].map(({ minExtendedCost, pointsOff }) => (
            <tr key={minExtendedCost} role="row" className={`${ROW} border-t border-line py-2.5`}>
              <th role="rowheader" scope="row" className="pr-3 text-left font-normal @max-[36rem]:col-span-4 @max-[36rem]:mb-1">
                {minExtendedCost === 0 ? (
                  `Costs us less than ${moneyWhole(BREAKS[0].minExtendedCost)}`
                ) : (
                  <>
                    {moneyWhole(minExtendedCost)} or more<span className="text-ink-2">, {points(pointsOff)}</span>
                  </>
                )}
              </th>
              {TIERS.map((tier) => {
                const [target, floor] = [rule.target[tier] - pointsOff, rule.floor[tier]];
                return (
                  <td key={tier} role="cell" className={PAIR}>
                    <span className="pr-2 text-right @max-[36rem]:pr-1.5">{floorLabel(Math.max(target, floor))}</span>
                    <span className="text-small text-ink-3 @max-[40rem]:text-micro @max-[36rem]:block @max-[36rem]:pr-1.5">
                      {target < floor ? "floor" : ""}
                    </span>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
