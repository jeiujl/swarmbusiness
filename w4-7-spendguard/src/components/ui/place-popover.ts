export type Side = "top" | "bottom" | "left" | "right";
export type Align = "start" | "center" | "end";

export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface PlaceOptions {
  side: Side;
  align: Align;
  /** Distance from the anchor. */
  gap: number;
  /** Smallest distance from the edge of the window. */
  margin: number;
}

export interface Placement {
  left: number;
  top: number;
  /** Where it ended up, after a flip. */
  side: Side;
  /** The height the window leaves it there. A longer menu scrolls. */
  maxHeight: number;
}

const OPPOSITE: Record<Side, Side> = { top: "bottom", bottom: "top", left: "right", right: "left" };

/**
 * Puts a menu or a tooltip beside its anchor. It flips to the other side when the preferred one is too small
 * and the other has more room, slides along the anchor to stay inside the window, and says how tall it can be.
 */
export function placePopover(
  anchor: Box,
  size: { width: number; height: number },
  view: { width: number; height: number },
  { side, align, gap, margin }: PlaceOptions,
): Placement {
  const room: Record<Side, number> = {
    top: anchor.top - gap - margin,
    bottom: view.height - (anchor.top + anchor.height) - gap - margin,
    left: anchor.left - gap - margin,
    right: view.width - (anchor.left + anchor.width) - gap - margin,
  };
  const vertical = side === "top" || side === "bottom";
  const needed = vertical ? size.height : size.width;
  const opposite = OPPOSITE[side];
  const used = room[side] < needed && room[opposite] > room[side] ? opposite : side;

  const [anchorStart, anchorLength, length, limit] = vertical
    ? [anchor.left, anchor.width, size.width, view.width]
    : [anchor.top, anchor.height, size.height, view.height];
  const offset = { start: 0, center: (anchorLength - length) / 2, end: anchorLength - length }[align];
  // The start edge wins when the popover is larger than the window, so its first words stay readable.
  const along = Math.max(margin, Math.min(anchorStart + offset, limit - margin - length));

  const maxHeight = vertical ? Math.max(room[used], 0) : view.height - 2 * margin;

  switch (used) {
    case "top":
      return { left: along, top: anchor.top - gap - Math.min(size.height, maxHeight), side: used, maxHeight };
    case "bottom":
      return { left: along, top: anchor.top + anchor.height + gap, side: used, maxHeight };
    case "left":
      return { left: anchor.left - gap - size.width, top: along, side: used, maxHeight };
    case "right":
      return { left: anchor.left + anchor.width + gap, top: along, side: used, maxHeight };
  }
}
