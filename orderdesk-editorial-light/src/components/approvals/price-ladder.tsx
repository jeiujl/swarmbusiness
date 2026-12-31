"use client";

import clsx from "clsx";
import { useWidth } from "@/components/charts";
import { unitMoney } from "@/lib/format";
import type { PriceCheck } from "@/lib/types";

/** Room a label needs, and how far a row of them keeps from the ends. */
const LABEL = 76;

/** Moves labels apart just enough to read, keeping their order and staying inside the width. */
export function spread(wanted: number[], gap: number, low: number, high: number): number[] {
  const order = wanted.map((at, i) => ({ at, i })).sort((a, b) => a.at - b.at);
  let edge = -Infinity;
  for (const label of order) edge = label.at = Math.max(label.at, low, edge + gap);
  edge = Infinity;
  for (const label of order.reverse()) edge = label.at = Math.min(label.at, high, edge - gap);
  const placed: number[] = [];
  for (const { at, i } of order) placed[i] = at;
  return placed;
}

interface Mark {
  label: string;
  value: number;
}

/**
 * One line of money: what it costs us, the floor, our price, and where the price
 * in question stands between them. Every figure on it is also in the text beside
 * it, so it is a picture to a screen reader.
 */
export function PriceLadder({
  price,
  asked,
  askedLabel,
  lastPaid,
  className,
}: {
  price: Pick<PriceCheck, "cost" | "floorPrice" | "tierPrice">;
  asked: number;
  /** "They ask", "Renee asks for". */
  askedLabel: string;
  lastPaid?: number;
  className?: string;
}) {
  const [box, width] = useWidth();
  const { cost, floorPrice, tierPrice } = price;

  const theirs: Mark[] = [
    { label: askedLabel, value: asked },
    ...(lastPaid !== undefined && lastPaid !== asked ? [{ label: "Last paid", value: lastPaid }] : []),
  ];
  const ours: Mark[] = [
    { label: "Cost", value: cost },
    { label: "Floor", value: floorPrice },
    ...(tierPrice > floorPrice ? [{ label: "Our price", value: tierPrice }] : []),
  ];

  const values = [...theirs, ...ours].map(({ value }) => value);
  const [from, to] = [Math.min(...values), Math.max(...values)];
  const span = to - from || cost || 1;
  const pad = Math.min(LABEL / 2 + 4, width / 8);
  const x = (value: number) => pad + ((value - from) / span) * (width - 2 * pad);
  const place = (marks: Mark[]) =>
    spread(marks.map(({ value }) => x(value)), LABEL, LABEL / 2, width - LABEL / 2);

  const above = place(theirs);
  const below = place(ours);

  const label = ({ label, value }: Mark, at: number, strong: boolean) => (
    <span
      key={label}
      className="absolute flex -translate-x-1/2 flex-col items-center text-micro whitespace-nowrap text-ink-3"
      style={{ left: at }}
    >
      {label}
      <span className={clsx("text-small text-ink", strong && "font-semibold")}>{unitMoney(value)}</span>
    </span>
  );

  return (
    <div ref={box} aria-hidden="true" className={clsx("relative h-29", className)}>
      {width > 0 ? (
        <>
          <div className="absolute inset-x-0 top-0">{theirs.map((mark, i) => label(mark, above[i], i === 0))}</div>
          <svg width={width} height={44} className="absolute top-9 left-0 overflow-visible">
            <rect x={0} y={20} width={Math.max(0, x(cost))} height={4} className="fill-stop-line" />
            <rect x={x(cost)} y={20} width={Math.max(0, x(floorPrice) - x(cost))} height={4} className="fill-check-line" />
            <rect x={x(floorPrice)} y={20} width={Math.max(0, width - x(floorPrice))} height={4} className="fill-good-line" />
            {ours.map(({ label, value }, i) => (
              <path
                key={label}
                d={`M${x(value)} 15 V31 L${below[i]} 41`}
                fill="none"
                className="stroke-ink-3"
                strokeWidth={1}
              />
            ))}
            {theirs.map(({ label, value }, i) => (
              <g key={label}>
                <path d={`M${above[i]} 3 L${x(value)} 12 V20`} fill="none" className="stroke-ink-3" strokeWidth={1} />
                <circle
                  cx={x(value)}
                  cy={22}
                  r={i === 0 ? 6 : 5}
                  strokeWidth={2}
                  className={i === 0 ? "fill-ink stroke-paper" : "fill-paper stroke-ink-3"}
                />
              </g>
            ))}
          </svg>
          <div className="absolute inset-x-0 top-20">{ours.map((mark, i) => label(mark, below[i], false))}</div>
        </>
      ) : null}
    </div>
  );
}
