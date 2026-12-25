import { useEffect, type RefObject } from "react";

/**
 * How wide Messages would draw this bubble: as wide as its longest line and no
 * wider. CSS fills whatever width it was given once a text wraps.
 */
export function hugged(bubble: HTMLElement): number {
  const text = document.createRange();
  text.selectNodeContents(bubble);
  const lines = [...text.getClientRects()];
  if (!lines.length) return bubble.offsetWidth;
  // It may be measured while it's still growing into place.
  const scale = bubble.getBoundingClientRect().width / bubble.offsetWidth || 1;
  const longest = Math.max(...lines.map((line) => line.right)) - Math.min(...lines.map((line) => line.left));
  const { paddingLeft, paddingRight } = getComputedStyle(bubble);
  return Math.ceil(longest / scale + parseFloat(paddingLeft) + parseFloat(paddingRight));
}

/** Keeps every bubble inside at the width Messages would give it. Only their right edges move, so nothing else does. */
export function useHug(box: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const bubbles = [...el.querySelectorAll<HTMLElement>("div.bubble")];
    const fit = () => {
      for (const bubble of bubbles) bubble.style.width = "";
      const widths = bubbles.map(hugged);
      bubbles.forEach((bubble, i) => (bubble.style.width = `${widths[i]}px`));
    };
    const watcher = new ResizeObserver(fit);
    watcher.observe(el);
    // The words change width when the font arrives. The box around them doesn't.
    let gone = false;
    document.fonts.ready.then(() => gone || fit());
    return () => {
      gone = true;
      watcher.disconnect();
    };
  }, [box]);
}
