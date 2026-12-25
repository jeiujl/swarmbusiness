"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useDesk } from "@/lib/store";
import { factMarkOf, factOf, markOf, rowOf, useBench } from "./bench";

/** Where the thread leaves the document and where it arrives, in window coordinates. */
interface Ends {
  x0: number;
  y0: number;
  y1: number;
  /** The panes it may be seen in. */
  source: DOMRect;
  order: DOMRect;
}

const RADIUS = 8;
/** Room left of the divider in which the thread runs up or down. */
const LANE = 11;
/** How far into the order pane it reaches. */
const REACH = 10;
const DRAW_MS = 200;

const paneOf = (element: Element) => element.closest("[data-pane]")?.getBoundingClientRect() ?? null;

/** What is selected right now, as two places on the page. Null when one of them is not there. */
function findEnds(): Ends | null {
  const { factId } = useBench.getState();
  const { activeLineId } = useDesk.getState();
  const [mark, target] = factId
    ? [factMarkOf(factId), factOf(factId)]
    : activeLineId
      ? [markOf(activeLineId), rowOf(activeLineId)?.firstElementChild]
      : [null, null];
  if (!mark || !target) return null;

  const words = mark.getClientRects()[0];
  const source = paneOf(mark);
  const order = paneOf(target);
  if (!words || !source || !order || source.width === 0 || order.width === 0) return null;
  const row = target.getBoundingClientRect();
  return {
    x0: words.right,
    y0: words.bottom + 1,
    // Beside the first row of type, or the middle of a single word.
    y1: row.top + Math.min(18, row.height / 2),
    source,
    order,
  };
}

const clamp = (value: number, { top, bottom }: DOMRect) => Math.max(top + 10, Math.min(bottom - 10, value));

/** Right, around a corner, along the divider, around another corner, and in. */
function route(x0: number, y0: number, lane: number, x1: number, y1: number): string {
  const drop = y1 - y0;
  if (Math.abs(drop) < 1) return `M${x0} ${y0}H${x1}`;
  const r = Math.min(RADIUS, Math.abs(drop) / 2);
  const down = Math.sign(drop);
  return [
    `M${Math.min(x0, lane - r)} ${y0}`,
    `H${lane - r}`,
    `Q${lane} ${y0} ${lane} ${y0 + r * down}`,
    `V${y1 - r * down}`,
    `Q${lane} ${y1} ${lane + r} ${y1}`,
    `H${x1}`,
  ].join("");
}

/** A small arrowhead at an end that is off screen, pointing to where it went. */
const chevron = (x: number, y: number, up: boolean) =>
  up ? `M${x - 4} ${y + 3}l4 -4l4 4` : `M${x - 4} ${y - 3}l4 4l4 -4`;

/**
 * The carbon line from a line of the order to the words it came from. Drawn by
 * hand on scroll, resize and selection, never on a timer, so it costs nothing
 * while nobody moves. It is an ornament to a screen reader: the marks and rows
 * say the same through aria-current.
 */
export function Thread({ frame }: { frame: RefObject<HTMLDivElement | null> }) {
  const group = useRef<SVGGElement>(null);
  const line = useRef<SVGPathElement>(null);
  const heads = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const box = frame.current!;
    let scheduled = 0;
    let fresh = false;

    const draw = () => {
      scheduled = 0;
      const ends = findEnds();
      const g = group.current!;
      g.style.opacity = ends ? "1" : "0";
      if (!ends) return;

      const { left, top } = box.getBoundingClientRect();
      const { source, order } = ends;
      const y0 = clamp(ends.y0, source);
      const y1 = clamp(ends.y1, order);
      const lane = order.left - LANE;
      const x0 = Math.min(ends.x0, lane - RADIUS);
      const x1 = order.left + REACH;
      const lost = Math.abs(y0 - ends.y0) > 1;
      const under = Math.abs(y1 - ends.y1) > 1;

      line.current!.setAttribute("d", route(x0 - left, y0 - top, lane - left, x1 - left, y1 - top));
      dot.current!.setAttribute("cx", String(x1 - left));
      dot.current!.setAttribute("cy", String(y1 - top));
      dot.current!.style.opacity = under ? "0" : "1";
      heads.current!.setAttribute(
        "d",
        [
          lost ? chevron(x0 - left, y0 - top, ends.y0 < y0) : "",
          under ? chevron(x1 - left, y1 - top, ends.y1 < y1) : "",
        ].join(""),
      );
      if (lost || under) g.style.opacity = "0.45";
      if (fresh && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        line.current!.animate(
          [
            { strokeDasharray: "1", strokeDashoffset: 1 },
            { strokeDasharray: "1", strokeDashoffset: 0 },
          ],
          { duration: DRAW_MS, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
        );
      }
      fresh = false;
    };
    const update = () => {
      scheduled ||= requestAnimationFrame(draw);
    };
    const redraw = () => {
      fresh = true;
      update();
    };

    const stops = [
      useDesk.subscribe((now, before) => {
        if (now.activeLineId !== before.activeLineId) redraw();
        else if (now.stage !== before.stage || now.work !== before.work) update();
      }),
      useBench.subscribe((now, before) => {
        if (now.factId !== before.factId) redraw();
      }),
    ];
    const resized = new ResizeObserver(update);
    [box, ...box.querySelectorAll("[data-pane], [data-pane] > *")].forEach((el) => resized.observe(el));
    box.addEventListener("scroll", update, { capture: true, passive: true });
    update();

    return () => {
      cancelAnimationFrame(scheduled);
      stops.forEach((stop) => stop());
      resized.disconnect();
      box.removeEventListener("scroll", update, { capture: true });
    };
  }, [frame]);

  return (
    <svg aria-hidden="true" className="pointer-events-none absolute inset-0 z-2 hidden size-full overflow-hidden lg:block">
      <g
        ref={group}
        opacity={0}
        fill="none"
        stroke="var(--color-carbon)"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="transition-opacity duration-150"
      >
        <path ref={line} pathLength={1} />
        <path ref={heads} />
        <circle ref={dot} r={3} fill="var(--color-carbon)" stroke="none" />
      </g>
    </svg>
  );
}
