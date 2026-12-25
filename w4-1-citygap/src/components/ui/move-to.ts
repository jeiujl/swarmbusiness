/** Scrolls to an element and moves the keyboard there, at once for people who asked for less motion. */
export function moveTo(
  element: HTMLElement | null | undefined,
  block: ScrollLogicalPosition = "start",
): void {
  if (!element) return;
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  element.scrollIntoView({ block, behavior: still ? "auto" : "smooth" });
  element.focus({ preventScroll: true });
}
