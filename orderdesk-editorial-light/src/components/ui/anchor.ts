export interface Placement {
  side?: "top" | "bottom";
  align?: "start" | "center" | "end";
}

/** Distance kept from the window's edges, and from the thing it belongs to. */
const EDGE = 8;
const GAP = 4;

const clamp = (value: number, max: number) => Math.max(EDGE, Math.min(value, max));

/** Puts a floating box next to its anchor, flipping or nudging it to stay on screen. */
function place(anchor: Element, box: HTMLElement, { side = "bottom", align = "start" }: Placement) {
  const at = anchor.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = box;
  const { innerWidth, innerHeight } = window;

  const left = { start: at.left, center: at.left + (at.width - width) / 2, end: at.right - width }[align];
  const below = at.bottom + GAP;
  const above = at.top - height - GAP;
  const fitsBelow = below + height <= innerHeight - EDGE;
  const fitsAbove = above >= EDGE;
  const wantsBelow = side === "bottom" ? fitsBelow || !fitsAbove : !fitsAbove && fitsBelow;

  box.style.left = `${clamp(left, innerWidth - width - EDGE)}px`;
  box.style.top = `${clamp(wantsBelow ? below : above, innerHeight - height - EDGE)}px`;
}

/** Keeps a box beside its anchor while things scroll and resize. Returns the way to stop. */
export function follow(anchor: Element, box: HTMLElement, placement: Placement = {}): () => void {
  const update = () => place(anchor, box, placement);
  update();
  window.addEventListener("scroll", update, { capture: true, passive: true });
  window.addEventListener("resize", update);
  const resized = new ResizeObserver(update);
  resized.observe(box);
  return () => {
    window.removeEventListener("scroll", update, { capture: true });
    window.removeEventListener("resize", update);
    resized.disconnect();
  };
}
