"use client";

import { useEffect, useRef, type RefObject } from "react";
import { useDesk } from "@/lib/store";
import { factMarksOf, factOf, marksOf, rowOf, useBench } from "./bench";

/** Where the thread leaves the document, where it leaves the paper, and where it arrives. */
interface Course {
  x0: number;
  y0: number;
  /** Paper that lay askew takes it along up to its edge. */
  xe: number;
  ye: number;
  y1: number;
}

/** The selected words on one row of text, and how low the thread runs under them on the left. */
interface Stretch {
  left: number;
  right: number;
  top: number;
  bottom: number;
  under: number;
}

/** What is selected, in window coordinates, and the room each end has to be seen in. */
interface Ends {
  /** In reading order. The thread leaves from the first. */
  words: Stretch[];
  /** How far down the rows of the paper go for every pixel to the right, and where the paper ends. */
  slope: number;
  edge: number;
  y1: number;
  source: { top: number; bottom: number };
  order: { top: number; bottom: number; left: number };
}

const RADIUS = 8;
/** Room left of the divider in which the thread runs up or down. */
const LANE = 11;
/** How far into the order pane it reaches. */
const REACH = 10;
const STROKE_WIDTH = 1.5;
/** The paper between two strokes of the highlighter (.marker in globals.css). It runs along the upper one. */
const STROKE_GAP = 4;
/** How long it takes to appear, and to move over to another line. */
const DRAW_MS = 220;
const GLIDE_MS = 180;

const boxOf = (element: Element, pane: string) =>
  element.closest(`[data-pane="${pane}"]`)?.getBoundingClientRect() ?? null;

/** From the middle of a row of type down to where the thread runs. A row of a table has a hairline to run on. */
function depthUnder(mark: HTMLElement, height: number): number {
  const { display, lineHeight } = getComputedStyle(mark);
  return display === "table-row"
    ? (height - STROKE_WIDTH) / 2
    : (parseFloat(lineHeight) - STROKE_GAP + STROKE_WIDTH) / 2;
}

/** The browser reports a box for every piece of the text. This joins the ones that stand side by side. */
function stretches(marks: HTMLElement[], slope: number): Stretch[] {
  const rows: Stretch[] = [];
  for (const mark of marks) {
    for (const { left, right, top, bottom, width, height } of mark.getClientRects()) {
      if (width < 1) continue;
      const row = rows.at(-1);
      const middle = (top + bottom) / 2;
      if (row && middle > row.top && middle < row.bottom) {
        row.right = Math.max(row.right, right);
        row.top = Math.min(row.top, top);
        row.bottom = Math.max(row.bottom, bottom);
      } else {
        const under = middle - (slope * width) / 2 + depthUnder(mark, height);
        rows.push({ left, right, top, bottom, under });
      }
    }
  }
  return rows;
}

/** What is selected right now, as two places on the page. Null when one of them is not there. */
function findEnds(): Ends | null {
  const { factId } = useBench.getState();
  const { activeLineId } = useDesk.getState();
  const [marks, target] = factId
    ? [factMarksOf(factId), factOf(factId)]
    : activeLineId
      ? [marksOf(activeLineId), rowOf(activeLineId)?.firstElementChild]
      : [[], null];
  const paper = marks[0]?.closest<HTMLElement>("[data-tilt]");
  const slope = Math.tan((Number(paper?.dataset.tilt ?? 0) * Math.PI) / 180);
  const words = stretches(marks, slope);
  if (!words[0] || !target) return null;

  const source = boxOf(marks[0], "source");
  const order = boxOf(target, "order");
  if (!source?.width || !order?.width) return null;
  const row = target.getBoundingClientRect();
  // Rows go out of sight behind the column headings, not at the edge of the pane.
  const headings = factId ? null : document.querySelector("[data-lines-head]")?.getBoundingClientRect();
  return {
    words,
    slope,
    edge: paper?.getBoundingClientRect().right ?? 0,
    // Beside the first row of type, or the middle of a single word.
    y1: row.top + Math.min(18, row.height / 2),
    source,
    order: { left: order.left, bottom: order.bottom, top: Math.max(order.top, headings?.bottom ?? 0) },
  };
}

const clamp = (value: number, { top, bottom }: { top: number; bottom: number }) =>
  Math.max(top + 10, Math.min(bottom - 10, value));

const between = (from: number, to: number, part: number) => from + (to - from) * part;

/** Starts at once and settles gently. */
const settle = (part: number) => 1 - (1 - part) ** 3;

/** Under the words, on to the divider, around a corner, along it, around another corner, and in. */
function route({ x0, y0, xe, ye, y1 }: Course, lane: number, x1: number): string {
  const drop = y1 - ye;
  const words = `M${x0} ${y0}L${xe} ${ye}`;
  if (Math.abs(drop) < 1) return `${words}H${x1}`;
  const r = Math.min(RADIUS, Math.abs(drop) / 2);
  const down = Math.sign(drop);
  return [
    words,
    `H${lane - r}`,
    `Q${lane} ${ye} ${lane} ${ye + r * down}`,
    `V${y1 - r * down}`,
    `Q${lane} ${y1} ${lane + r} ${y1}`,
    `H${x1}`,
  ].join("");
}

/** A small arrowhead at an end that is off screen, pointing to where it went. */
const chevron = (x: number, y: number, up: boolean) =>
  up ? `M${x - 4} ${y + 3}l4 -4l4 4` : `M${x - 4} ${y - 3}l4 4l4 -4`;

const COURSE: (keyof Course)[] = ["x0", "y0", "xe", "ye", "y1"];

/** On the way from one course to another. */
const midway = (from: Course, to: Course, part: number): Course =>
  Object.fromEntries(COURSE.map((at) => [at, between(from[at], to[at], part)])) as unknown as Course;

const isCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The carbon line from a line of the order to the words it came from: it
 * underlines them, and runs on from there. It is drawn when something moves or
 * another line is chosen, and never on a timer, so it costs nothing while
 * nobody touches anything. To a screen reader it is an ornament: the marks and
 * rows say the same through aria-current.
 */
export function Thread({ frame }: { frame: RefObject<HTMLDivElement | null> }) {
  const group = useRef<SVGGElement>(null);
  const line = useRef<SVGPathElement>(null);
  const extras = useRef<SVGPathElement>(null);
  const dot = useRef<SVGCircleElement>(null);

  useEffect(() => {
    const box = frame.current!;
    let scheduled = 0;
    /** Another line was chosen since the last drawing. */
    let turned = false;
    /** Where it was last drawn, and where it is coming from while it moves over. */
    let drawn: Course | null = null;
    let glide: { from: Course; since: number } | null = null;

    const draw = (now: number) => {
      scheduled = 0;
      const g = group.current;
      // React lets go of the drawing a moment before it stops this effect.
      if (!g) return;
      const ends = findEnds();
      if (!ends) {
        g.style.opacity = "0";
        drawn = glide = null;
        return;
      }

      const { left, top } = box.getBoundingClientRect();
      const { words, slope, edge, source, order } = ends;
      const lane = order.left - LANE - left;
      const x1 = order.left + REACH - left;
      const y0 = clamp(words[0].under, source);
      const y1 = clamp(ends.y1, order);
      const lost = Math.abs(y0 - words[0].under) > 1;
      const under = Math.abs(y1 - ends.y1) > 1;
      const x0 = Math.min((lost ? words[0].right : words[0].left) - left, lane - RADIUS);
      const xe = lost ? x0 : Math.max(x0, Math.min(edge - left, lane - RADIUS));
      const goal: Course = { x0, y0: y0 - top, xe, ye: y0 - top + slope * (xe - x0), y1: y1 - top };
      const alsoUnder = words
        .slice(1)
        .filter((more) => more.under > source.top && more.under < source.bottom)
        .map((more) => {
          const width = more.right - more.left;
          return `M${more.left - left} ${more.under - top}l${width} ${slope * width}`;
        });

      const appears = drawn === null;
      if (turned) glide = drawn && !isCalm() ? { from: drawn, since: now } : null;
      const part = glide ? Math.min(1, (now - glide.since) / GLIDE_MS) : 1;
      const at = glide ? midway(glide.from, goal, settle(part)) : goal;

      line.current!.setAttribute("d", route(at, lane, x1));
      extras.current!.setAttribute(
        "d",
        [
          ...alsoUnder,
          lost ? chevron(at.x0, at.y0, words[0].under < y0) : "",
          under ? chevron(x1, at.y1, ends.y1 < y1) : "",
        ].join(""),
      );
      dot.current!.setAttribute("cx", String(x1));
      dot.current!.setAttribute("cy", String(at.y1));
      dot.current!.style.opacity = under ? "0" : "1";
      g.style.opacity = lost || under ? "0.45" : "1";

      if (appears && !isCalm()) {
        line.current!.animate(
          { strokeDasharray: ["1", "1"], strokeDashoffset: [1, 0] },
          { duration: DRAW_MS, easing: "cubic-bezier(0.2, 0.7, 0.2, 1)" },
        );
      }
      drawn = at;
      turned = false;
      if (part < 1) scheduled = requestAnimationFrame(draw);
      else glide = null;
    };
    const update = () => {
      scheduled ||= requestAnimationFrame(draw);
    };
    const turn = () => {
      turned = true;
      update();
    };

    const stops = [
      useDesk.subscribe((now, before) => {
        if (now.activeLineId !== before.activeLineId) turn();
        else if (now.stage !== before.stage || now.work !== before.work) update();
      }),
      useBench.subscribe((now, before) => {
        if (now.factId !== before.factId) turn();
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
    <svg aria-hidden="true" className="print:hidden pointer-events-none absolute inset-0 z-3 hidden size-full overflow-hidden lg:block">
      <g
        ref={group}
        opacity={0}
        fill="none"
        stroke="var(--color-carbon)"
        strokeWidth={STROKE_WIDTH}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="transition-opacity duration-150"
      >
        <path ref={line} pathLength={1} />
        <path ref={extras} />
        <circle ref={dot} r={3} fill="var(--color-carbon)" stroke="none" />
      </g>
    </svg>
  );
}
