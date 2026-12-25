/** Air between the bars at the top and what was scrolled to. */
const GAP_PX = 10;

/**
 * Scrolls the page so that everything from `first` down to `last` is on screen, between the console,
 * whatever sticks below it and the tab bar. Does nothing when it all is already, so on a laptop the
 * page never moves.
 */
export function bringIntoView(first: HTMLElement, last: HTMLElement, stuckHeight: number): void {
  const styles = getComputedStyle(document.documentElement);
  const bar = (name: string) => parseFloat(styles.getPropertyValue(name)) || 0;
  const top = bar("--console-h") + stuckHeight;
  const bottom = window.innerHeight - bar("--tabbar-h");

  const from = first.getBoundingClientRect().top;
  if (from >= top && last.getBoundingClientRect().bottom <= bottom) return;
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  window.scrollBy({ top: from - top - GAP_PX, behavior: still ? "auto" : "smooth" });
}
