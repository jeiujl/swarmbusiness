"use client";

import { useRouter } from "next/navigation";
import { type MouseEvent, type PointerEvent, useEffect, useMemo, useRef, useState } from "react";
import { ContactLink, responseTone } from "@/components/lead";
import { placeLabels, textWidth } from "@/components/ui/ruler-geometry";
import { ago, latency, plural } from "@/lib/format";
import { useElementSize, useNow } from "@/lib/hooks";
import { ROUTES } from "@/lib/routes";
import type { Lead, ResponseSample } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ChartTip, Tip } from "./chart-tip";
import {
  axisEnd,
  axisLabels,
  axisTicks,
  heightBetween,
  type PlacedDot,
  pileUp,
  shareAt,
  type TickLevel,
} from "./strip-geometry";
import { useRoving } from "./use-roving";

export interface StripSample extends ResponseSample {
  /** Set for leads that still exist. */
  lead?: Lead;
}

/** A pointer this close to a dot means that dot. */
const REACH = 26;

/** Slower than this is a straggler, not part of the crowd. */
const CROWD_MS = 60_000;

/** The AI answers in seconds. Whoever waited minutes was rung back by a person. */
export const BY_PERSON = "by a person";
const NOTE_REM = { width: 4.5, height: 0.875 };

/** In rem, so the drawing grows with the type when presenting. */
const TICK_REM: Record<TickLevel, number> = { tall: 0.5625, mid: 0.375, short: 0.1875 };
const BAND_REM = 2.75;
const GAP_REM = 0.5;
/** Kept free even when nobody is new, so the page does not move when somebody is. */
const NEWEST_LINE_REM = { width: 18, height: 1.5 };

/** `pile` and the sizes of the words are in rem. `size` is the type size of the number. */
const SCALES = {
  phone: {
    pitches: [8, 7, 6],
    pile: 6.5,
    words: { size: 1.5, height: 3.25, number: "text-2xl", unit: "text-xs" },
  },
  desk: {
    pitches: [12, 11, 10, 9, 8, 7],
    pile: 7.5,
    words: { size: 2, height: 3.75, number: "text-3xl", unit: "text-sm" },
  },
  stage: {
    pitches: [17, 16, 15, 14, 13, 12, 11, 10, 9, 8],
    pile: 8.5,
    words: { size: 3.5, height: 5, number: "text-display", unit: "text-sm" },
  },
} as const;

type Words = (typeof SCALES)[keyof typeof SCALES]["words"];

/** Rough width of a big number with its unit, in rem: enough to know which dots are in its way. */
function wordsWidth(ms: number, { size }: Words): number {
  return Math.max(8, latency(ms).length * 0.56 * size);
}

/** One dot per lead: how long each waited, now against before. */
export function ResponseStrip({
  now,
  before,
  typicalNowMs,
  typicalBeforeMs,
  newest,
  large,
}: {
  /** Oldest first, so the newest lands on top of its pile. */
  now: StripSample[];
  before: StripSample[];
  typicalNowMs: number;
  typicalBeforeMs: number;
  /** The lead that just came in through the simulator. Ringed and named. */
  newest?: Lead;
  /** Bigger, for a shared screen. */
  large: boolean;
}) {
  const plot = useRef<HTMLDivElement>(null);
  const { width, rem, dpr } = useElementSize(plot);
  const router = useRouter();
  const [activeId, setActiveId] = useState<string | null>(null);
  const [isTouch, setIsTouch] = useState(false);
  /** The first tap on a dot only says who it is. */
  const isPreview = useRef(false);

  const isPhone = width < 560;
  const scale = SCALES[isPhone ? "phone" : large ? "stage" : "desk"];
  const layout = useMemo(() => {
    const endMs = axisEnd(Math.max(0, ...now.map(({ ms }) => ms), ...before.map(({ ms }) => ms)));
    const box = { width, endMs, maxHeight: scale.pile * rem };
    const top = pileUp(now, { ...box, pitches: scale.pitches });
    /* The same size of dot on both sides, so that one dot always means one lead. */
    const bottom = pileUp(before, { ...box, pitches: [top.pitch] });
    return { endMs, top, bottom };
  }, [now, before, width, rem, scale]);
  const { endMs, top, bottom } = layout;
  const { pitch } = top;

  useEffect(() => {
    if (!isTouch || activeId === null) return;
    const dismiss = (event: Event) => {
      if (!plot.current?.contains(event.target as Node)) setActiveId(null);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [isTouch, activeId]);

  const crowd = top.dots.filter(({ sample }) => sample.ms < CROWD_MS);
  const stragglers = top.dots.filter(({ sample }) => sample.ms >= CROWD_MS);
  /* Nobody waited longer than the last straggler, so the axis beyond it is free. */
  const noteLeft = Math.max(...stragglers.map(({ x }) => x)) + pitch / 2 + 0.375 * rem;
  const hasNote =
    stragglers.length > 0 &&
    stragglers.every(({ sample }) => isByPerson(sample)) &&
    noteLeft + NOTE_REM.width * rem <= width;
  const wordsLeft = crowd.reduce((edge, { x }) => Math.max(edge, x + pitch / 2 + 1.25 * rem), 0);
  const clear = (pile: typeof top, widthRem: number) =>
    heightBetween(pile, wordsLeft, wordsLeft + widthRem * rem) + GAP_REM * rem;
  const isNoteInTheWay =
    hasNote && noteLeft < wordsLeft + wordsWidth(typicalNowMs, scale.words) * rem;
  const topLift = Math.max(
    clear(top, NEWEST_LINE_REM.width),
    isNoteInTheWay ? (NOTE_REM.height + 2 * GAP_REM) * rem : 0,
  );
  const bottomDrop = clear(bottom, wordsWidth(typicalBeforeMs, scale.words));
  const topHeight = Math.max(
    top.height,
    topLift + (scale.words.height + NEWEST_LINE_REM.height) * rem,
  );
  const bottomHeight = Math.max(bottom.height, bottomDrop + scale.words.height * rem);
  const band = Math.round(BAND_REM * rem);

  /** Middle of a dot, from the top left of the plot. */
  const placeOf = (dot: PlacedDot<StripSample>) => ({
    x: dot.x,
    y:
      dot.sample.group === "now"
        ? topHeight - dot.lift - pitch / 2
        : topHeight + band + dot.lift + pitch / 2,
  });

  const tipPlace = (dot: PlacedDot<StripSample>) => {
    const { x, y } = placeOf(dot);
    if (dot.sample.group === "before") return { x, y: y + pitch / 2, below: true };
    /* A phone has no room to spare: above the whole plot, clear of the pile and the finger. */
    return { x, y: isPhone ? 0 : y - pitch / 2 };
  };

  const nearest = (event: PointerEvent): string | null => {
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    let found: string | null = null;
    let least = REACH;
    for (const dot of [...top.dots, ...bottom.dots]) {
      const { x, y } = placeOf(dot);
      const away = Math.hypot(x - px, y - py);
      if (away < least) {
        least = away;
        found = dot.sample.id;
      }
    }
    return found;
  };

  const active = [...top.dots, ...bottom.dots].find(({ sample }) => sample.id === activeId);
  /* Beside the big number there is room for the crowd to introduce itself, one by one. */
  const isBeside = !isPhone && active?.sample.group === "now" && active.sample.ms < CROWD_MS;

  const onClickCapture = (event: MouseEvent) => {
    if (isPreview.current) {
      event.preventDefault();
      event.stopPropagation();
      isPreview.current = false;
      return;
    }
    const isOnLink = (event.target as Element).closest("a") !== null;
    if (!isOnLink && active?.sample.leadId) router.push(ROUTES.contact(active.sample.leadId));
  };

  const lane = { pitch, activeId, onActive: setActiveId };

  return (
    <div
      ref={plot}
      className={cn("relative touch-pan-y select-none", active?.sample.leadId && "cursor-pointer")}
      style={{ height: topHeight + band + bottomHeight }}
      onPointerMove={(event) => event.pointerType === "mouse" && setActiveId(nearest(event))}
      onPointerLeave={(event) => event.pointerType === "mouse" && setActiveId(null)}
      onPointerDown={(event) => {
        const id = nearest(event);
        const touched = event.pointerType !== "mouse";
        isPreview.current = touched && id !== null && id !== activeId;
        setIsTouch(touched);
        setActiveId(id);
      }}
      onClickCapture={onClickCapture}
    >
      {width > 0 && (
        <>
          <Axis width={width} endMs={endMs} rem={rem} dpr={dpr} band={band} top={topHeight} />
          <Lane
            {...lane}
            label={`Now: ${plural(now.length, "answered lead")}. Arrow keys move between them.`}
            dots={top.dots}
            placeOf={placeOf}
            newestId={newest?.id}
          />
          <Lane
            {...lane}
            label={`Before PulseDesk: ${plural(before.length, "lead")}. Arrow keys move between them.`}
            dots={bottom.dots}
            placeOf={placeOf}
          />
          <div
            className="pointer-events-none absolute z-10 flex items-end gap-5"
            style={{
              left: wordsLeft,
              maxWidth: width - wordsLeft,
              bottom: band + bottomHeight + topLift,
            }}
          >
            <div className="min-w-0">
              <Typical
                ms={now.length > 0 ? typicalNowMs : null}
                unit="typical wait now"
                size={scale.words}
              />
              {newest && <Newest lead={newest} />}
            </div>
            {isBeside && (
              <Tip className="max-w-72 min-w-0">
                <About sample={active.sample} hint={isTouch} />
              </Tip>
            )}
          </div>
          <div
            className="pointer-events-none absolute"
            style={{ left: wordsLeft, top: topHeight + band + bottomDrop }}
          >
            <Typical
              ms={before.length > 0 ? typicalBeforeMs : null}
              unit="typical wait before"
              size={scale.words}
              isQuiet
            />
          </div>
          {hasNote && (
            <p
              className="pointer-events-none absolute flex items-center text-xs leading-none whitespace-nowrap text-ink-3"
              style={{
                left: noteLeft,
                bottom: band + bottomHeight + 1,
                height: Math.max(pitch, NOTE_REM.height * rem),
              }}
            >
              {BY_PERSON}
            </p>
          )}
          {active && !isBeside && (
            <ChartTip {...tipPlace(active)} width={width}>
              <About sample={active.sample} hint={isTouch} />
            </ChartTip>
          )}
        </>
      )}
    </div>
  );
}

export function isByPerson({ lead }: StripSample): boolean {
  return lead?.answeredBy === "human";
}

/** Who a dot is, in a few words. */
function About({ sample, hint }: { sample: StripSample; hint: boolean }) {
  const now = useNow();
  const { lead, ms } = sample;
  if (!lead) {
    return (
      <>
        Waited <span className="num">{latency(ms)}</span>
        <span className="block text-ink-2">{sample.label}</span>
      </>
    );
  }
  return (
    <>
      <span className="flex justify-between gap-4">
        <span className="truncate font-medium">{lead.name}</span>
        <span className="num shrink-0">{latency(ms)}</span>
      </span>
      <span className="block truncate text-ink-2">{lead.need}</span>
      <span className="block text-ink-3">
        {ago(lead.createdAt, now)}
        {isByPerson(sample) && `, answered ${BY_PERSON}`}
        {hint && ". Tap again to open"}
      </span>
    </>
  );
}

function Typical({
  ms,
  unit,
  size,
  isQuiet = false,
}: {
  ms: number | null;
  unit: string;
  size: Words;
  isQuiet?: boolean;
}) {
  return (
    <p className="whitespace-nowrap">
      <span className={cn("block font-semibold", size.number, isQuiet && "text-ink-2")}>
        {ms === null ? "None yet" : latency(ms)}
      </span>
      <span className={cn("mt-0.5 block text-ink-2", size.unit)}>{unit}</span>
    </p>
  );
}

/** Explains the ring on the strip, and leads to whoever it stands for. */
function Newest({ lead }: { lead: Lead }) {
  if (lead.firstResponseMs === null) return null;
  return (
    <ContactLink
      leadId={lead.id}
      className="pointer-events-auto mt-1 flex h-5 w-fit max-w-full items-center gap-[0.3em] rounded-xs text-sm hover:underline"
    >
      <span
        aria-hidden
        className="mr-0.5 size-2.5 shrink-0 rounded-full border-[1.5px] border-ink"
      />
      <span className="truncate">{lead.name}</span>
      <span className="shrink-0">
        just now: <span className="num">{latency(lead.firstResponseMs)}</span>
      </span>
    </ContactLink>
  );
}

function Lane({
  label,
  dots,
  placeOf,
  pitch,
  activeId,
  onActive,
  newestId,
}: {
  label: string;
  dots: PlacedDot<StripSample>[];
  placeOf: (dot: PlacedDot<StripSample>) => { x: number; y: number };
  pitch: number;
  activeId: string | null;
  onActive: (id: string | null) => void;
  newestId?: string;
}) {
  const byWait = dots.toSorted((a, b) => a.sample.ms - b.sample.ms);
  const { onKeyDown, itemProps } = useRoving(byWait.map(({ sample }) => sample.id));
  const [present] = useState(() => new Set(dots.map(({ sample }) => sample.id)));
  if (dots.length === 0) return null;
  return (
    <div role="group" aria-label={label} onKeyDown={onKeyDown}>
      {byWait.map((dot) => {
        const { id, lead, ms } = dot.sample;
        const { x, y } = placeOf(dot);
        const shared = {
          ...itemProps(id),
          onFocus: () => onActive(id),
          onBlur: () => onActive(null),
          style: { left: x - pitch / 2, top: y - pitch / 2, width: pitch, height: pitch },
          className: "absolute flex items-center justify-center rounded-full outline-offset-1",
        };
        const face = (
          <span
            className={cn(
              "rounded-full",
              lead
                ? TONE[responseTone(lead, lead.createdAt)]
                : "bg-ink-3 forced-colors:bg-[GrayText]",
              !present.has(id) && "animate-pop-in",
              id === newestId && "z-10 ring-2 ring-ink ring-offset-2 ring-offset-card",
              id === activeId &&
                id !== newestId &&
                "z-10 ring-1 ring-ink ring-offset-2 ring-offset-card",
            )}
            style={{ width: pitch - 2, height: pitch - 2 }}
          />
        );
        return lead ? (
          <ContactLink
            key={id}
            leadId={lead.id}
            aria-label={`${lead.name}, answered in ${latency(ms)}${isByPerson(dot.sample) ? ` ${BY_PERSON}` : ""}`}
            {...shared}
          >
            {face}
          </ContactLink>
        ) : (
          <span key={id} role="img" aria-label={`Waited ${latency(ms)}`} {...shared}>
            {face}
          </span>
        );
      })}
    </div>
  );
}

const TONE = {
  answered: "bg-answered forced-colors:bg-[CanvasText]",
  waiting: "bg-waiting forced-colors:bg-[CanvasText]",
  missed: "bg-missed forced-colors:bg-[CanvasText]",
} as const;

/** A ruler with ticks on both edges: "now" stands on the top one, "before" hangs from the bottom. */
function Axis({
  width,
  endMs,
  rem,
  dpr,
  band,
  top,
}: {
  width: number;
  endMs: number;
  rem: number;
  dpr: number;
  band: number;
  top: number;
}) {
  const line = Math.max(1, Math.round(dpr)) / dpr;
  const x = (ms: number) => Math.round(shareAt(ms, endMs) * (width - line) * dpr) / dpr;
  const ticks = axisTicks(width, endMs);
  const path = (level: TickLevel) => {
    const tall = Math.round(TICK_REM[level] * rem);
    return ticks
      .filter((tick) => tick.level === level)
      .map(({ ms }) => {
        const left = x(ms);
        const down = `M${left} 0h${line}v${tall}h${-line}z`;
        const up = `M${left} ${band - tall}h${line}v${tall}h${-line}z`;
        return down + up;
      })
      .join("");
  };

  const labels = axisLabels(endMs);
  const size = 0.6875 * rem;
  const lefts = placeLabels(
    labels.map(({ ms, text, isMain }) => ({
      id: text,
      x: x(ms),
      width: textWidth(text, size) + 2,
      weight: isMain ? 1 : 0,
    })),
    width,
    14,
  );

  return (
    <div aria-hidden className="absolute inset-x-0" style={{ top, height: band }}>
      <svg
        width={width}
        height={band}
        shapeRendering="crispEdges"
        className="block forced-colors:*:fill-[CanvasText]"
      >
        <path
          d={`M0 0h${width}v${line}h${-width}zM0 ${band - line}h${width}v${line}h${-width}z`}
          className="fill-white/20"
        />
        <path d={path("short")} className="fill-ink-4" />
        <path d={path("mid")} className="fill-ink-4" />
        <path d={path("tall")} className="fill-ink-3" />
      </svg>
      {labels.map(({ text, isMain }) => {
        const left = lefts.get(text);
        return left === undefined ? null : (
          <span
            key={text}
            className={cn(
              "num absolute top-1/2 -translate-y-1/2 text-center text-2xs whitespace-nowrap",
              isMain ? "text-ink-2" : "text-ink-3",
            )}
            style={{ left, width: textWidth(text, size) + 2 }}
          >
            {text}
          </span>
        );
      })}
    </div>
  );
}
