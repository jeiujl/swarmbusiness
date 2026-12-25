/** Clear of the edge, and of the ring drawn around a ticket or a focused row. */
const GAP_PX = 8;

/**
 * Brings `target` into view inside its own scroller and leaves the page where it is, which
 * `scrollIntoView` would not. The scroller has to be positioned. Give it `scroll-smooth` to glide.
 */
export function scrollWithin(scroller: HTMLElement, target: HTMLElement): void {
  const top = target.offsetTop - GAP_PX;
  const bottom = target.offsetTop + target.offsetHeight + GAP_PX;
  if (top < scroller.scrollTop) scroller.scrollTop = top;
  else if (bottom > scroller.scrollTop + scroller.clientHeight)
    scroller.scrollTop = Math.min(top, bottom - scroller.clientHeight);
}
