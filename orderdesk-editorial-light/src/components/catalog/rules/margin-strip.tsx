"use client";

import clsx from "clsx";
import Link from "next/link";
import { useMemo, useState, type PointerEvent, type ReactNode } from "react";
import { spread } from "@/components/approvals/price-ladder";
import { useWidth } from "@/components/charts";
import { Popover } from "@/components/ui";
import { TIER_LABEL, TIERS, type Category } from "@/data/categories";
import { floorLabel } from "@/lib/floors";
import { allOf, percent, plural, quantity, unitMoney } from "@/lib/format";
import { heldTo, type Sold } from "@/lib/impact";
import { marginPct } from "@/lib/pricing";
import type { MarginRule, Tier } from "@/lib/types";

const R = 3.5;
/** How far apart two dots have to be to stand side by side. */
const PITCH = 2 * R + 1;
/** How high a stack of them may get. A tall one is pressed together, so every dot still shows. */
const ROOM = 26;
/** Where the scale is drawn, under the dots. */
const BASE = ROOM + 2 * R + 5;
const BAR = 4;
const LANE = BASE + BAR + 20;
const PAD = 14;

/** Stands each dot on the lowest free place above its margin, and says how far apart the places are. */
function stack(xs: number[]): { level: number[]; rise: number } {
  const ends: number[] = [];
  const level: number[] = [];
  for (const i of xs.map((_, i) => i).sort((a, b) => xs[a] - xs[b])) {
    const free = ends.findIndex((end) => xs[i] - end >= PITCH);
    level[i] = free < 0 ? ends.length : free;
    ends[level[i]] = xs[i];
  }
  return { level, rise: Math.min(PITCH, ROOM / Math.max(1, ends.length - 1)) };
}

/** The part of the scale this category needs. Set by what is saved, so it stands still while a floor moves. */
function scaleOf({ floor, target }: MarginRule, lines: Sold[]): [number, number] {
  const margins = lines.flatMap(({ marginPct: margin, asked, cost }) =>
    asked === null ? [margin] : [margin, marginPct(asked, cost)],
  );
  const low = Math.min(...Object.values(floor), ...margins) - 0.05;
  const high = Math.max(...Object.values(target), ...margins) + 0.02;
  const from = Math.floor(low * 20) / 20;
  return [low > -0.05 ? Math.max(0, from) : from, Math.ceil(high * 20) / 20];
}

const askedMargin = ({ asked, cost }: Sold) => (asked === null ? null : marginPct(asked, cost));

function LineWords({ line }: { line: Sold }) {
  const { qty, item, price, asked, allowed } = line;
  return (
    <>
      {quantity(qty)} {item} at {unitMoney(price)}
      {asked === null ? null : `, up from ${unitMoney(asked)}`}
      {allowed ? ", approved by a manager" : null}
    </>
  );
}

const THUMB = clsx(
  "pointer-events-none absolute m-0 h-8 cursor-ew-resize touch-pan-y appearance-none bg-transparent outline-none [--thumb:1.25rem] touch:[--thumb:2.5rem]",
  "[&::-webkit-slider-runnable-track]:h-8 [&::-webkit-slider-runnable-track]:bg-transparent",
  "[&::-webkit-slider-thumb]:pointer-events-auto [&::-webkit-slider-thumb]:h-8 [&::-webkit-slider-thumb]:w-(--thumb) [&::-webkit-slider-thumb]:cursor-ew-resize [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:bg-transparent",
  "[&::-moz-range-track]:bg-transparent",
  "[&::-moz-range-thumb]:pointer-events-auto [&::-moz-range-thumb]:h-8 [&::-moz-range-thumb]:w-(--thumb) [&::-moz-range-thumb]:cursor-ew-resize [&::-moz-range-thumb]:border-0 [&::-moz-range-thumb]:bg-transparent",
);

/** One kind of account: what went out to it, its floor to drag and its target. */
function Lane({
  lines,
  tier,
  floor,
  saved,
  target,
  scale,
  width,
  current,
  name,
  onGrab,
  onFloor,
  onDrop,
}: {
  lines: Sold[];
  tier: Tier;
  /** The floor being tried, and the one in force. */
  floor: number;
  saved: number;
  target: number;
  scale: [number, number];
  width: number;
  current: boolean;
  /** "Breakers, Contract" */
  name: string;
  onGrab: () => void;
  onFloor: (floor: number) => void;
  onDrop: () => void;
}) {
  const [near, setNear] = useState<string | null>(null);

  const [from, to] = scale;
  const x = placeOn(scale, width);
  const xs = lines.map(({ marginPct: margin }) => x(margin));
  const { level, rise } = stack(xs);
  const y = (i: number) => BASE - 4 - R - level[i] * rise;
  const [floorAt, targetAt] = spread([x(floor), x(target)], 38, PAD, width - PAD);
  const lowest = Math.max(0, from);
  const at = lines.findIndex(({ key }) => key === near);
  const pointed = lines[at];

  const find = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const [px, py] = [event.clientX - box.left, event.clientY - box.top];
    let best = { key: null as string | null, away: 12 };
    lines.forEach((line, i) => {
      const asked = askedMargin(line);
      for (const cx of asked === null ? [xs[i]] : [xs[i], x(asked)]) {
        const away = Math.hypot(cx - px, y(i) - py);
        if (away < best.away) best = { key: line.key, away };
      }
    });
    setNear(best.key);
  };

  return (
    <div
      className={clsx("grid grid-cols-[5.25rem_minmax(0,1fr)] rounded-control", current && "bg-desk")}
      style={{ height: LANE }}
    >
      <p className={clsx("self-end pb-4 pl-2 text-small", current ? "font-medium" : "text-ink-2")}>
        {TIER_LABEL[tier]}
        <span className="block text-micro font-normal text-ink-3">
          {lines.length > 0 ? plural(lines.length, "price") : "None yet"}
        </span>
      </p>
      <div className="relative" onPointerMove={find} onPointerLeave={() => setNear(null)}>
        {width > 0 ? (
          <>
            <svg aria-hidden="true" width={width} height={LANE} className="absolute inset-0 overflow-visible">
              {ticksOf(scale).map((tick) => (
                <path key={tick} d={`M${x(tick)} 0 V${LANE}`} className="stroke-line" strokeWidth={1} />
              ))}
              {from < 0 ? <rect x={x(from)} y={BASE} width={x(0) - x(from)} height={BAR} className="fill-stop-line" /> : null}
              <rect x={x(lowest)} y={BASE} width={x(floor) - x(lowest)} height={BAR} className="fill-check-line" />
              <rect x={x(floor)} y={BASE} width={x(to) - x(floor)} height={BAR} className="fill-good-line" />
              <path d={`M${x(target)} ${BASE - 4} v${BAR + 8}`} className="stroke-ink-3" strokeWidth={1.5} />
              {saved !== floor ? (
                <path d={`M${x(saved)} 4 V${BASE + BAR}`} className="stroke-edge" strokeWidth={1} strokeDasharray="2 3" />
              ) : null}
              {lines.map((line, i) => {
                const asked = askedMargin(line);
                return asked === null ? null : (
                  <path key={line.key} d={`M${x(asked) + R} ${y(i)} H${xs[i] - R}`} className="stroke-edge" strokeWidth={1} />
                );
              })}
              {lines.map((line, i) => {
                const asked = askedMargin(line);
                const fate = heldTo(line, floor);
                const r = line.key === near ? R + 1.5 : R + 0.5;
                return (
                  <g key={line.key} strokeWidth={1}>
                    {asked === null ? null : (
                      <circle
                        cx={x(asked)}
                        cy={y(i)}
                        r={r}
                        className={fate === "passes" ? "fill-check stroke-paper" : "fill-paper stroke-edge"}
                      />
                    )}
                    <circle
                      cx={xs[i]}
                      cy={y(i)}
                      r={r}
                      className={
                        fate === "stops"
                          ? "fill-stop stroke-paper"
                          : fate === "passes" && line.allowed
                            ? "fill-check stroke-paper"
                            : line.allowed
                              ? "fill-paper stroke-ink-2"
                              : fate === "passes"
                                ? "fill-paper stroke-line-2"
                                : "fill-ink-2 stroke-paper"
                      }
                    />
                  </g>
                );
              })}
              <rect x={x(floor) - 5} y={BASE - 6} width={10} height={16} rx={3} className="fill-ink" />
              <path d={`M${x(floor) - 1.5} ${BASE - 1.5} v7 m3 -7 v7`} className="stroke-paper" strokeWidth={1} />
            </svg>
            <span
              aria-hidden="true"
              className={clsx("absolute -translate-x-1/2 text-micro font-semibold", saved !== floor && "text-carbon")}
              style={{ left: floorAt, top: BASE + 12 }}
            >
              {floorLabel(floor)}
            </span>
            <span
              aria-hidden="true"
              className="absolute -translate-x-1/2 text-micro text-ink-3"
              style={{ left: targetAt, top: BASE + 12 }}
            >
              {floorLabel(target)}
            </span>
            {/* The same floor is a field in the table, which is where the keyboard finds it. */}
            <input
              type="range"
              aria-hidden="true"
              tabIndex={-1}
              title={`Floor for ${name}`}
              min={lowest * 100}
              max={target * 100}
              step={0.5}
              value={Math.max(lowest, floor) * 100}
              onPointerDown={onGrab}
              onChange={(event) => onFloor(Number(event.target.value) / 100)}
              onPointerUp={onDrop}
              onKeyUp={onDrop}
              className={THUMB}
              style={{
                left: `calc(${x(lowest)}px - var(--thumb) / 2)`,
                width: `calc(${x(target) - x(lowest)}px + var(--thumb))`,
                top: BASE - 14,
              }}
            />
            {pointed ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute z-2 max-w-72 rounded-control border border-line bg-paper px-3 py-2 text-small shadow-pop"
                style={{
                  bottom: LANE - y(at) + 10,
                  ...(xs[at] > width / 2 ? { right: width - xs[at] - 12 } : { left: xs[at] - 12 }),
                }}
              >
                <span className="flex items-baseline justify-between gap-4">
                  <span className="truncate font-medium">{pointed.customer}</span>
                  {percent(pointed.marginPct)}
                </span>
                <span className="block text-ink-2">
                  <LineWords line={pointed} />
                </span>
              </span>
            ) : null}
          </>
        ) : null}
      </div>
    </div>
  );
}

const ticksOf = ([from, to]: [number, number]): number[] => {
  const first = Math.ceil(from * 10 - 1e-9);
  const last = Math.floor(to * 10 + 1e-9);
  return Array.from({ length: Math.max(0, last - first + 1) }, (_, i) => (first + i) / 10);
};

const placeOn = ([from, to]: [number, number], width: number) => (margin: number) =>
  PAD + ((Math.min(to, Math.max(from, margin)) - from) / (to - from)) * (width - 2 * PAD);

/** What a mark in the chart stands for. */
function Key({ mark, width = 10, children }: { mark: ReactNode; width?: number; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <svg aria-hidden="true" width={width} height={10} className="shrink-0">
        {mark}
      </svg>
      {children}
    </span>
  );
}

const dot = (look: string, cx = 5) => <circle cx={cx} cy={5} r={R} strokeWidth={1.25} className={look} />;

/**
 * What really went out in one category, one dot for each price on a scale of
 * margin and one lane for each kind of account, with the floors as handles to
 * drag across them. The same prices are there as a list.
 */
export function MarginStrip({
  category,
  lines,
  days,
  saved,
  next,
  at,
  onGrab,
  onFloor,
  onDrop,
}: {
  category: Category;
  /** Every price that went out in this category. */
  lines: Sold[];
  days: number;
  /** The rule in force, and as it would be. */
  saved: MarginRule;
  next: MarginRule;
  at: Tier | null;
  onGrab: (tier: Tier) => void;
  onFloor: (tier: Tier, floor: number) => void;
  onDrop: (tier: Tier) => void;
}) {
  const [box, width] = useWidth();
  const scale = useMemo(() => scaleOf(saved, lines), [saved, lines]);
  const fates = lines.map((line) => heldTo(line, next.floor[line.tier]));
  const held = lines.some(({ asked }) => asked !== null);
  const allowed = lines.some((line) => line.allowed);

  return (
    <div>
      <div className="grid grid-cols-[5.25rem_minmax(0,1fr)]">
        <span />
        <span ref={box} className="h-0" />
      </div>
      {TIERS.map((tier) => (
        <Lane
          key={tier}
          tier={tier}
          lines={lines.filter((line) => line.tier === tier)}
          floor={next.floor[tier]}
          saved={saved.floor[tier]}
          target={saved.target[tier]}
          scale={scale}
          width={width}
          current={tier === at}
          name={`${category.label}, ${TIER_LABEL[tier]}`}
          onGrab={() => onGrab(tier)}
          onFloor={(floor) => onFloor(tier, floor)}
          onDrop={() => onDrop(tier)}
        />
      ))}
      <div aria-hidden="true" className="relative ml-21 h-6 text-micro text-ink-3">
        {width > 0
          ? ticksOf(scale).map((tick) => (
              <span key={tick} className="absolute top-2 -translate-x-1/2" style={{ left: placeOn(scale, width)(tick) }}>
                {floorLabel(tick)}
              </span>
            ))
          : null}
      </div>
      <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 pl-2 text-micro text-ink-2">
        <Key mark={<rect x={1} y={0} width={8} height={10} rx={3} className="fill-ink" />}>Floor, drag it</Key>
        <Key mark={<path d="M5 0 V10" className="stroke-ink-3" strokeWidth={1.5} />}>Target</Key>
        {lines.length > 0 ? <Key mark={dot("fill-ink-2 stroke-ink-2")}>Went out</Key> : null}
        {held ? (
          <Key
            width={22}
            mark={
              <>
                <path d="M7 5 H15" className="stroke-edge" strokeWidth={1} />
                {dot("fill-paper stroke-edge", 4.5)}
                {dot("fill-ink-2 stroke-ink-2", 17)}
              </>
            }
          >
            Asked for, then held
          </Key>
        ) : null}
        {allowed ? <Key mark={dot("fill-paper stroke-ink-2")}>Approved under the floor</Key> : null}
        {fates.includes("stops") ? <Key mark={dot("fill-stop stroke-stop")}>Would have stopped</Key> : null}
        {fates.includes("passes") ? <Key mark={dot("fill-check stroke-check")}>Would have gone out as asked</Key> : null}
      </p>
      {lines.length > 0 ? (
        <Popover
          label={`${category.label}, prices of the last ${days} days`}
          bare
          align="end"
          className="mt-2 ml-2 rounded-tag text-small text-carbon hover:underline touch:min-h-10"
          trigger={lines.length === 1 ? "See it as a list" : `See ${allOf(lines.length)} as a list`}
          panelClassName="w-96"
        >
          {() => <PriceList lines={lines} next={next} />}
        </Popover>
      ) : null}
    </div>
  );
}

function PriceList({ lines, next }: { lines: Sold[]; next: MarginRule }) {
  return (
    <div className="max-h-96 overflow-y-auto px-4 pb-2">
      {TIERS.map((tier) => {
        const theirs = lines.filter((line) => line.tier === tier).sort((a, b) => a.marginPct - b.marginPct);
        return theirs.length === 0 ? null : (
          <section key={tier}>
            <h3 className="flex justify-between gap-4 border-b border-line pt-4 pb-1.5 text-small">
              <span className="font-semibold">{TIER_LABEL[tier]}</span>
              <span className="text-ink-2">Floor {floorLabel(next.floor[tier])}</span>
            </h3>
            <ul>
              {theirs.map((line) => (
                <li key={line.key} className="flex items-baseline justify-between gap-4 border-b border-line py-2 last:border-0">
                  <span className="min-w-0">
                    <Link
                      href={`/quotes/${line.quoteId}`}
                      className="block truncate rounded-tag font-medium hover:text-carbon hover:underline"
                    >
                      {line.customer}
                    </Link>
                    <span className="block text-small text-ink-2">
                      <LineWords line={line} />
                    </span>
                  </span>
                  <span className={clsx("shrink-0", heldTo(line, next.floor[tier]) === "stops" && "font-medium text-stop")}>
                    {percent(line.marginPct)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
