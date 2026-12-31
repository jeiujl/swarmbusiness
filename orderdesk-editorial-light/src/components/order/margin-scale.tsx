import clsx from "clsx";
import { unitMoney } from "@/lib/format";
import type { PriceCheck } from "@/lib/types";

/**
 * Where a price stands between what the item cost and what we aim to sell it
 * for, with the floor as the line it should not cross. The figures are written
 * out beside it, so it is decoration to a screen reader.
 */
export function MarginScale({ price, at, className }: { price: PriceCheck; at: number; className?: string }) {
  const { cost, floorPrice, tierPrice } = price;
  const span = Math.max(tierPrice - cost, cost * 0.05);
  const low = cost - span * 0.35;
  const high = tierPrice + span * 0.35;
  const place = (value: number) => Math.max(0, Math.min(100, ((value - low) / (high - low)) * 100));
  const under = at < floorPrice;
  const marks = [
    { label: "Cost", value: cost },
    { label: "Floor", value: floorPrice },
    { label: "Target", value: tierPrice },
  ];

  return (
    <div aria-hidden="true" className={clsx("relative h-12 text-micro text-ink-3", className)}>
      <div className="absolute inset-x-0 top-2.5 h-1 rounded-full bg-line" />
      <div
        className="absolute top-2.5 right-0 h-1 rounded-r-full bg-good-line"
        style={{ left: `${place(floorPrice)}%` }}
      />
      {marks.map(({ label, value }) => (
        <div key={label} className="absolute top-1.5" style={{ left: `${place(value)}%` }}>
          <span className="block h-3 w-px bg-ink-3" />
          <span className="absolute top-4 -translate-x-1/2 text-center leading-4 whitespace-nowrap">
            {label}
            <br />
            {unitMoney(value)}
          </span>
        </div>
      ))}
      <span
        className={clsx(
          "drawn-mark absolute top-1 size-4 -translate-x-1/2 rounded-full border-2 border-paper transition-[left] duration-150 ease-settle",
          at < cost ? "bg-stop" : under ? "bg-check" : "bg-good",
        )}
        style={{ left: `${place(at)}%` }}
      />
    </div>
  );
}
