import { markOf, rowOf, useBench } from "@/components/workbench/bench";
import type { Target } from "@/lib/pitch";
import { TOUR } from "@/lib/tour";

/** Finds what a step points at, on the real page. */

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

const seen = (element: Element | null | undefined): HTMLElement | null =>
  element instanceof HTMLElement && element.getClientRects().length > 0 ? element : null;

const firstSeen = (within: ParentNode | null, css: string): HTMLElement | null =>
  [...(within?.querySelectorAll(css) ?? [])].map(seen).find((element) => element !== null) ?? null;

/** The order line a step is about, if it is about one. */
export const lineOf = (target: Target | null): string | null =>
  (target && "line" in target && target.line) || null;

/** Null while it is not on the page, or on it and out of sight. */
export function find(target: Target): HTMLElement | null {
  if ("css" in target) return firstSeen(document, target.css);
  if (!("tour" in target)) return seen(rowOf(target.line));
  return firstSeen(target.line ? rowOf(target.line) : document, `[data-tour="${target.tour}"]`);
}

/** The places to light: what the step is about, and the words in the document it came from. */
export function places(target: Target): HTMLElement[] {
  const line = lineOf(target);
  // An alert that was answered by hand is gone, and its line is still there.
  const main = find(target) ?? (line ? seen(rowOf(line)) : null);
  const words = main && line ? seen(markOf(line)) : null;
  return [main, words].filter((element) => element !== null);
}

/** A window too narrow for both sides of the workbench turns to the one this is on. */
export const face = (target: Target) =>
  useBench.setState({ side: "tour" in target && target.tour === TOUR.source ? "document" : "order" });

const calm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

const scrollers = new WeakMap<Element, Element[]>();

/** Everything around an element that scrolls, out to the page itself. */
function scrollersOf(element: Element): Element[] {
  const known = scrollers.get(element);
  if (known) return known;
  const found: Element[] = [];
  for (let box = element.parentElement; box; box = box.parentElement) {
    if (box.id === "main" || /auto|scroll/.test(getComputedStyle(box).overflowY)) found.push(box);
    if (box.id === "main") break;
  }
  scrollers.set(element, found);
  return found;
}

/** The part of an element that can be seen, with some air around it. Null when all of it is scrolled away. */
export function boxOf(element: Element, air: number): Box | null {
  const { left, top, right, bottom } = element.getBoundingClientRect();
  const box = { left: left - air, top: top - air, right: right + air, bottom: bottom + air };
  for (const scroller of scrollersOf(element)) {
    const around = scroller.getBoundingClientRect();
    box.left = Math.max(box.left, around.left);
    box.top = Math.max(box.top, around.top);
    box.right = Math.min(box.right, around.right);
    box.bottom = Math.min(box.bottom, around.bottom);
  }
  return box.right - box.left > 2 * air && box.bottom - box.top > 2 * air ? box : null;
}

/** Room to leave above and below something before it counts as well in view. */
const MARGIN = 24;

/** Scrolls something to where it reads well, and leaves it alone when it is there already. */
export function bring(element: HTMLElement) {
  const [scroller] = scrollersOf(element);
  if (!scroller) return;
  const view = scroller.getBoundingClientRect();
  const { top, bottom, height } = element.getBoundingClientRect();
  const tall = height > view.height - 2 * MARGIN;
  if (!tall && top >= view.top + MARGIN && bottom <= view.bottom - MARGIN) return;
  element.scrollIntoView({ block: tall ? "start" : "center", behavior: calm() ? "auto" : "smooth" });
}
