"use client";

import clsx from "clsx";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { useReducedMotion } from "@/lib/hooks";
import { pageOf, useStage } from "./director";
import { boxOf, places, type Box } from "./targets";

/** Room between a thing and the edge of the light around it. */
const AIR = 6;
const RADIUS = 8;
const TRAVEL_MS = 260;

const settle = (t: number) => 1 - (1 - t) ** 3;

const between = (from: Box, to: Box, t: number): Box => ({
  left: from.left + (to.left - from.left) * t,
  top: from.top + (to.top - from.top) * t,
  right: from.right + (to.right - from.right) * t,
  bottom: from.bottom + (to.bottom - from.bottom) * t,
});

/** Outline of a box. Eased corners need room: a box scrolled nearly away has none. */
function outline({ left, top, right, bottom }: Box, eased: boolean): string {
  const r = eased ? Math.max(0, Math.min(RADIUS, (right - left) / 2, (bottom - top) / 2)) : 0;
  return `M${left + r} ${top}H${right - r}a${r} ${r} 0 0 1 ${r} ${r}V${bottom - r}a${r} ${r} 0 0 1 ${-r} ${r}H${left + r}a${r} ${r} 0 0 1 ${-r} ${-r}V${top + r}a${r} ${r} 0 0 1 ${r} ${-r}Z`;
}

const round = ({ left, top, right, bottom }: Box): Box => ({
  left: Math.round(left),
  top: Math.round(top),
  right: Math.round(right),
  bottom: Math.round(bottom),
});

/**
 * Dims the page around what a step is about, and the customer's own words for it
 * when they are on show. It only draws: clicks, scrolling and typing go through.
 */
export function Spotlight() {
  const wanted = useStage((s) => s.wanted);
  // Not on a page somebody went to by hand.
  const here = pageOf(wanted?.path ?? "") === usePathname();
  const lit = useStage((s) => s.status === "there") && here && wanted !== null && wanted.at !== null && wanted.dim;
  const calm = useReducedMotion();
  const shade = useRef<SVGPathElement>(null);
  const ring = useRef<SVGPathElement>(null);
  const last = useRef<{ page: string; box: Box } | null>(null);

  useEffect(() => {
    if (!lit || !wanted?.at) return;
    const { at, path } = wanted;
    const page = pageOf(path);
    const from = last.current?.page === page && !calm ? last.current.box : null;
    const start = performance.now();
    let frame = 0;
    let drawn: string | null = null;

    const draw = (now: number) => {
      frame = requestAnimationFrame(draw);
      const main = document.getElementById("main")?.getBoundingClientRect();
      const [target, words] = places(at).map((element) => boxOf(element, AIR));
      if (!main || window.location.pathname !== page) return;

      const t = from ? Math.min(1, (now - start) / TRAVEL_MS) : 1;
      const box = target && round(from && t < 1 ? between(from, target, settle(t)) : target);
      const holes = [box, words && round(words)].filter((hole) => hole !== null && hole !== undefined);
      const area = outline(main, false);
      const next = holes.map((hole) => outline(hole, true)).join("");
      if (next === drawn) return;
      drawn = next;
      // With the target scrolled away there is nothing to dim the rest for.
      shade.current?.setAttribute("d", next ? area + next : "");
      ring.current?.setAttribute("d", box ? outline(box, true) : "");
      if (box) last.current = { page, box };
    };

    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [lit, wanted, calm]);

  return (
    <svg
      aria-hidden="true"
      className={clsx(
        "pointer-events-none fixed inset-0 z-20 size-full transition-opacity duration-200 print:hidden",
        // Two steps on one page are a moment apart, and that should not blink.
        lit ? "opacity-100" : "opacity-0 delay-75",
      )}
    >
      <path ref={shade} fillRule="evenodd" className="fill-ink/18" />
      <path ref={ring} fill="none" strokeWidth={1.5} className="stroke-carbon" />
    </svg>
  );
}
