export interface Placement {
  side: "top" | "bottom";
  align: "start" | "center" | "end";
  /** Gap to the anchor in pixels. */
  gap: number;
}

const MARGIN = 8;

/**
 * Puts a fixed-position popup next to its anchor, on the other side when there is no room, and never
 * outside the window. Writes to the element directly so opening a menu costs one paint, not two.
 */
export function place(popup: HTMLElement, anchor: Element, { side, align, gap }: Placement): void {
  const box = anchor.getBoundingClientRect();
  const { offsetWidth: width, offsetHeight: height } = popup;
  const { clientWidth, clientHeight } = document.documentElement;

  const above = box.top - gap - height;
  const below = box.bottom + gap;
  const fitsAbove = above >= MARGIN;
  const fitsBelow = below + height <= clientHeight - MARGIN;
  const top =
    side === "top"
      ? fitsAbove || !fitsBelow
        ? above
        : below
      : fitsBelow || !fitsAbove
        ? below
        : above;

  const left =
    align === "start"
      ? box.left
      : align === "end"
        ? box.right - width
        : box.left + (box.width - width) / 2;

  const clamp = (value: number, max: number) => Math.max(MARGIN, Math.min(value, max - MARGIN));
  popup.style.top = `${Math.round(clamp(top, clientHeight - height))}px`;
  popup.style.left = `${Math.round(clamp(left, clientWidth - width))}px`;
}

/**
 * Lifts a popup above everything else, open dialogs included, where the browser can. The attribute
 * is set here and not in the markup because on its own it hides the element.
 */
export function raise(popup: HTMLElement): void {
  if (!popup.showPopover) return;
  popup.popover = "manual";
  popup.showPopover();
}
