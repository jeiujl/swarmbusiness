"use client";

import {
  type KeyboardEvent,
  type PointerEvent,
  useEffectEvent,
  useLayoutEffect,
  useMemo,
  useRef,
} from "react";
import { useElementSize, useReducedMotion } from "@/lib/hooks";
import type { Tone } from "@/lib/types";
import { clamp, cn } from "@/lib/utils";
import {
  multiples,
  placeLabels,
  rulerMsAt,
  rulerScale,
  rulerX,
  scaleLabel,
  textWidth,
} from "./ruler-geometry";

type RulerState = "pending" | "active" | "done";

/** Something that happened at one moment: a pin on the ruler. */
export interface RulerMark {
  id: string;
  /** Offset from zero. */
  atMs: number;
  /** One or two words. Shown when there is room. */
  label: string;
  tone?: Tone;
  state?: RulerState;
}

/** A stretch of time with a name, such as one beat of the pitch. */
export interface RulerSegment {
  id: string;
  startMs: number;
  endMs: number;
  /** One or two words. Shown when there is room. */
  label: string;
  state?: RulerState;
}

const PIN: Record<Tone, string> = {
  neutral: "fill-ink forced-colors:fill-[CanvasText]",
  info: "fill-ink forced-colors:fill-[CanvasText]",
  answered: "fill-answered",
  waiting: "fill-waiting",
  missed: "fill-missed",
};

const LABEL: Record<RulerState, string> = {
  pending: "text-ink-3",
  active: "text-ink",
  done: "text-ink-2",
};

/** Heights in px at the normal text size. */
const SIZES = {
  sm: { height: 20, label: 10, mid: 7, minor: 4, pin: 14, dot: 3, needle: 1 },
  md: { height: 32, label: 16, mid: 11, minor: 6, pin: 25, dot: 5, needle: 2 },
  lg: { height: 48, label: 24, mid: 16, minor: 9, pin: 38, dot: 5, needle: 2 },
} as const;

const NO_MARKS: RulerMark[] = [];
const NO_SEGMENTS: RulerSegment[] = [];

function seconds(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

function stateAt(ms: number, marks: RulerMark[], segments: RulerSegment[]): string | undefined {
  const segment = segments.find((item) => ms >= item.startMs && ms < item.endMs);
  return segment?.label ?? marks.filter((mark) => mark.atMs <= ms).at(-1)?.label;
}

/**
 * The ruler this product is named for: every tick is a tenth of a second.
 *
 * Live:   pass `startedAt` (performance.now()). The needle follows the real clock
 *         without rendering React, so it never drifts from the timer beside it.
 * Replay: pass `playheadMs` to place the needle yourself. Add `onScrub` and it
 *         becomes a slider for pointer, touch and keyboard.
 */
export function LatencyRuler({
  label,
  durationMs,
  marks = NO_MARKS,
  segments = NO_SEGMENTS,
  playheadMs,
  startedAt,
  minorMs = 100,
  majorMs = 1000,
  size = "md",
  showLabels = size !== "sm",
  onScrub,
  className,
}: {
  /** Read out in place of the drawing: "Seven steps in 3.7 seconds". */
  label: string;
  durationMs: number;
  marks?: RulerMark[];
  segments?: RulerSegment[];
  playheadMs?: number;
  startedAt?: number | null;
  /** Finest tick to draw. Thinned out when the ruler is too narrow for it. */
  minorMs?: number;
  majorMs?: number;
  size?: keyof typeof SIZES;
  /** "scale" keeps the times and drops the names, for a ruler beside a list that has them. */
  showLabels?: boolean | "scale";
  /** Makes the ruler a slider. Called with the time the person moved to. */
  onScrub?: (ms: number) => void;
  className?: string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const lit = useRef<HTMLDivElement>(null);
  const needle = useRef<HTMLDivElement>(null);
  const ghost = useRef<HTMLDivElement>(null);
  const readout = useRef<HTMLSpanElement>(null);
  /** Where the needle is now, for key presses that arrive between renders. */
  const at = useRef(0);
  const { width, rem, dpr } = useElementSize(track);
  const reducedMotion = useReducedMotion();

  const spec = SIZES[size];
  const grow = rem / 16;
  const height = Math.round(spec.height * grow);
  const tickWidth = Math.max(1, Math.round(dpr)) / dpr;
  const hasNeedle = startedAt !== undefined || playheadMs !== undefined;
  const scrubbing = onScrub !== undefined;

  const drawing = useMemo(() => {
    const scale = rulerScale({ durationMs, width, minorMs, majorMs });
    const box = { durationMs, width, dpr };
    const path = (at: number[], tall: number) => {
      const h = Math.round(tall * grow);
      return at
        .map(
          (ms) => `M${rulerX(ms, box, tickWidth)} ${height - h}h${tickWidth}v${h}h${-tickWidth}z`,
        )
        .join("");
    };
    const all = width > 0 ? multiples(scale.minorMs, durationMs) : [];
    const isLabel = (ms: number) => ms % scale.labelMs === 0;
    const isMid = (ms: number) => scale.midMs !== null && ms % scale.midMs === 0;
    return {
      scale,
      labels: all.filter(isLabel),
      labelPath: path(all.filter(isLabel), spec.label),
      midPath: path(
        all.filter((ms) => !isLabel(ms) && isMid(ms)),
        spec.mid,
      ),
      minorPath: path(
        all.filter((ms) => !isLabel(ms) && !isMid(ms)),
        spec.minor,
      ),
    };
  }, [durationMs, width, dpr, minorMs, majorMs, grow, height, tickWidth, spec]);

  /* Set by hand because React does not render while the clock is running. */
  const speak = useEffectEvent((ms: number) => {
    if (!onScrub || !root.current) return;
    const place = stateAt(ms, marks, segments);
    root.current.setAttribute("aria-valuenow", String(Math.round(ms)));
    root.current.setAttribute(
      "aria-valuetext",
      `${(ms / 1000).toFixed(1)} seconds${place ? `, ${place}` : ""}`,
    );
  });

  useLayoutEffect(() => {
    if (!hasNeedle || !width) return;
    let spoken = -1;
    const place = (ms: number) => {
      at.current = clamp(ms, 0, durationMs);
      const x = rulerX(at.current, { durationMs, width, dpr }, spec.needle);
      if (needle.current) needle.current.style.transform = `translateX(${x}px)`;
      if (lit.current) lit.current.style.clipPath = `inset(0 ${width - x - spec.needle}px 0 0)`;
    };
    if (startedAt === undefined || startedAt === null) {
      place(playheadMs ?? 0);
      speak(at.current);
      return;
    }
    let frame = 0;
    const tick = () => {
      const elapsed = performance.now() - startedAt;
      /* Reduced motion: still tells the time, in half-second steps instead of a glide. */
      place(reducedMotion && elapsed < durationMs ? Math.floor(elapsed / 500) * 500 : elapsed);
      const second = Math.floor(at.current / 1000);
      if (second !== spoken) {
        spoken = second;
        speak(at.current);
      }
      if (elapsed < durationMs) frame = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(frame);
  }, [hasNeedle, startedAt, playheadMs, durationMs, width, dpr, spec, reducedMotion]);

  const msUnder = (event: PointerEvent) => {
    const box = event.currentTarget.getBoundingClientRect();
    return rulerMsAt((event.clientX - box.left) / box.width, durationMs);
  };

  const showGhost = (event: PointerEvent) => {
    if (!ghost.current || !readout.current) return;
    const ms = msUnder(event);
    const x = rulerX(ms, { durationMs, width, dpr }, tickWidth);
    ghost.current.dataset.on = "true";
    ghost.current.style.transform = `translateX(${x}px)`;
    readout.current.textContent = seconds(ms);
    const half = readout.current.offsetWidth / 2;
    readout.current.style.transform = `translateX(${clamp(-half, -x, width - x - half * 2)}px)`;
  };

  const hideGhost = () => {
    if (ghost.current) delete ghost.current.dataset.on;
  };

  const onKeyDown = (event: KeyboardEvent) => {
    const step = event.shiftKey ? majorMs : drawing.scale.minorMs;
    const next: Record<string, number> = {
      ArrowRight: (Math.floor(at.current / step) + 1) * step,
      ArrowUp: (Math.floor(at.current / step) + 1) * step,
      ArrowLeft: (Math.ceil(at.current / step) - 1) * step,
      ArrowDown: (Math.ceil(at.current / step) - 1) * step,
      PageUp: at.current + majorMs,
      PageDown: at.current - majorMs,
      Home: 0,
      End: durationMs,
    };
    if (!(event.key in next)) return;
    event.preventDefault();
    onScrub?.(clamp(next[event.key], 0, durationMs));
  };

  const box = { durationMs, width, dpr };
  const labelPx = 11 * grow;
  const named = segments.length > 0 ? segments : marks;
  const hasNames = showLabels === true && named.length > 0;

  return (
    <div
      ref={root}
      className={cn(
        "w-full select-none",
        scrubbing && "cursor-pointer rounded-sm outline-offset-4",
        className,
      )}
      {...(onScrub
        ? {
            role: "slider",
            tabIndex: 0,
            "aria-label": label,
            "aria-valuemin": 0,
            "aria-valuemax": durationMs,
            "aria-valuenow": 0,
            onKeyDown,
          }
        : { role: "img", "aria-label": label })}
    >
      {hasNames && (
        <div aria-hidden className="pointer-events-none relative h-5 text-2xs font-medium">
          {segments.length > 0 ? (
            <SegmentNames segments={segments} box={box} labelPx={labelPx} />
          ) : (
            <MarkNames marks={marks} box={box} labelPx={labelPx} />
          )}
        </div>
      )}
      {/* The scale below the track is part of what a finger can hit. */}
      <div
        ref={track}
        className={cn(
          "relative",
          scrubbing &&
            "touch-pan-y before:absolute before:inset-x-0 before:-top-1 before:-bottom-5",
        )}
        style={{ height }}
        {...(onScrub && {
          onPointerDown: (event: PointerEvent<HTMLDivElement>) => {
            if (event.button !== 0) return;
            event.currentTarget.setPointerCapture(event.pointerId);
            onScrub(msUnder(event));
          },
          onPointerMove: (event: PointerEvent<HTMLDivElement>) => {
            if (event.pointerType === "mouse") showGhost(event);
            if (event.currentTarget.hasPointerCapture(event.pointerId)) onScrub(msUnder(event));
          },
          onPointerLeave: hideGhost,
        })}
      >
        <svg
          aria-hidden
          width={width}
          height={height}
          shapeRendering="crispEdges"
          className="absolute inset-0 block"
        >
          {segments.map((segment) => {
            const start = rulerX(segment.startMs, box, tickWidth);
            const end = rulerX(segment.endMs, box, tickWidth);
            return (
              <g key={segment.id}>
                {segment.state === "active" && (
                  <rect
                    x={start}
                    width={Math.max(0, end - start)}
                    height={height}
                    className="fill-white/8"
                  />
                )}
                {segment.startMs > 0 && (
                  <rect x={start} width={tickWidth} height={height} className="fill-ink-4" />
                )}
              </g>
            );
          })}
          <rect y={height - tickWidth} width={width} height={tickWidth} className="fill-white/20" />
          <path d={drawing.minorPath} className="fill-ink-4" />
          <path d={drawing.midPath} className="fill-ink-4" />
          <path d={drawing.labelPath} className="fill-ink-3" />
        </svg>
        {hasNeedle && (
          <div ref={lit} className="absolute inset-0" style={{ clipPath: "inset(0 100% 0 0)" }}>
            <svg
              aria-hidden
              width={width}
              height={height}
              shapeRendering="crispEdges"
              className="block fill-ink forced-colors:fill-[CanvasText]"
            >
              <rect y={height - tickWidth} width={width} height={tickWidth} />
              <path d={drawing.minorPath} className="fill-ink-2 forced-colors:fill-[CanvasText]" />
              <path d={drawing.midPath} />
              <path d={drawing.labelPath} />
            </svg>
          </div>
        )}
        <svg
          aria-hidden
          width={width}
          height={height}
          className="absolute inset-0 block overflow-visible"
        >
          {marks.map((mark) => (
            <Pin
              key={mark.id}
              mark={mark}
              box={box}
              spec={spec}
              grow={grow}
              height={height}
              tickWidth={tickWidth}
            />
          ))}
        </svg>
        {hasNeedle && (
          <div
            ref={needle}
            className="absolute inset-y-0 left-0 bg-white forced-colors:bg-[CanvasText]"
            style={{ width: spec.needle }}
          >
            {scrubbing && (
              <span className="absolute -top-1 left-1/2 h-3 w-2 -translate-x-1/2 rounded-xs bg-white forced-colors:bg-[CanvasText]" />
            )}
          </div>
        )}
        {scrubbing && (
          <div
            ref={ghost}
            aria-hidden
            className="pointer-events-none absolute inset-y-0 left-0 w-px bg-white/40 opacity-0 data-on:opacity-100"
          >
            <span
              ref={readout}
              className="num absolute top-full left-0 mt-0.5 rounded-sm bg-raised px-1 text-2xs leading-4.5 text-ink shadow-pop"
            />
          </div>
        )}
      </div>
      {showLabels && (
        <div aria-hidden className="num pointer-events-none relative mt-1 h-4 text-2xs text-ink-3">
          {drawing.labels.map((ms) => {
            const x = rulerX(ms, box, tickWidth);
            const atEnd = x > width - labelPx * 1.5;
            return (
              <span
                key={ms}
                className={cn(
                  "absolute",
                  atEnd ? "-translate-x-full" : ms > 0 && "-translate-x-1/2",
                )}
                style={{ left: atEnd ? width : x }}
              >
                {scaleLabel(ms, durationMs)}
              </span>
            );
          })}
        </div>
      )}
    </div>
  );
}

interface Box {
  durationMs: number;
  width: number;
  dpr: number;
}

function Pin({
  mark,
  box,
  spec,
  grow,
  height,
  tickWidth,
}: {
  mark: RulerMark;
  box: Box;
  spec: (typeof SIZES)[keyof typeof SIZES];
  grow: number;
  height: number;
  tickWidth: number;
}) {
  const x = rulerX(mark.atMs, box, tickWidth);
  const tall = Math.round(spec.pin * grow);
  const radius = (spec.dot * grow) / 2;
  const { state = "done", tone = "neutral" } = mark;
  /* Not there yet: dim. On its way: an open ring. Reached: solid. */
  return (
    <g className={state === "done" ? PIN[tone] : "fill-ink-4"}>
      <rect
        x={x}
        y={height - tall + (state === "active" ? Math.ceil(radius) : 0)}
        width={tickWidth}
        height={tall - (state === "active" ? Math.ceil(radius) : 0)}
        shapeRendering="crispEdges"
      />
      <circle
        cx={x + tickWidth / 2}
        cy={height - tall}
        r={radius}
        className={cn(
          state === "active" &&
            "fill-none stroke-ink stroke-[1.5] forced-colors:stroke-[CanvasText]",
        )}
      />
    </g>
  );
}

function MarkNames({ marks, box, labelPx }: { marks: RulerMark[]; box: Box; labelPx: number }) {
  const lefts = placeLabels(
    marks.map((mark, i) => ({
      id: mark.id,
      x: rulerX(mark.atMs, box),
      width: textWidth(mark.label, labelPx),
      weight: mark.state === "active" ? 3 : i === marks.length - 1 ? 2 : i === 0 ? 1 : 0,
    })),
    box.width,
  );
  return marks.map((mark) => {
    const left = lefts.get(mark.id);
    return left === undefined ? null : (
      <span
        key={mark.id}
        className={cn("absolute top-0 whitespace-nowrap", LABEL[mark.state ?? "done"])}
        style={{ left, width: textWidth(mark.label, labelPx), textAlign: "center" }}
      >
        {mark.label}
      </span>
    );
  });
}

function SegmentNames({
  segments,
  box,
  labelPx,
}: {
  segments: RulerSegment[];
  box: Box;
  labelPx: number;
}) {
  const names = segments.map((segment) => {
    const left = rulerX(segment.startMs, box);
    return {
      segment,
      left,
      width: textWidth(segment.label, labelPx),
      room: rulerX(segment.endMs, box) - left - 8,
    };
  });
  /* All of them, or only the one that is running: a half-labelled row reads as a mistake. */
  const allFit = names.every(({ width, room }) => width <= room);
  return names
    .filter(({ segment }) => allFit || segment.state === "active")
    .map(({ segment, left, width }) => (
      <span
        key={segment.id}
        className={cn("absolute top-0 whitespace-nowrap", LABEL[segment.state ?? "pending"])}
        style={{ left: clamp(left, 0, Math.max(0, box.width - width)) }}
      >
        {segment.label}
      </span>
    ));
}
