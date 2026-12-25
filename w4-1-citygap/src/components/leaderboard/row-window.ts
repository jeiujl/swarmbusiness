export interface RowWindow {
  /** Index of the first row to draw. */
  first: number;
  /** Index after the last row to draw. */
  end: number;
  /** In pixels, to size the gaps that stand in for the other rows. */
  rowHeight: number;
}

/** Rows drawn beyond the screen on each side, so scrolling and the Tab key never reach a gap. */
const MARGIN = 10;
/** The window moves this many rows at a time, so most scroll events change nothing. */
const STEP = 5;

/** Which rows of a long list are on screen. `top` is where the list starts, relative to the screen. */
export function rowWindow(
  top: number,
  screenHeight: number,
  rowHeight: number,
  count: number,
): RowWindow {
  const passed = Math.max(0, -top / rowHeight);
  const visible = Math.ceil(screenHeight / rowHeight);
  const start = Math.floor(Math.min(passed, count) / STEP) * STEP;
  return {
    first: Math.max(0, start - MARGIN),
    end: Math.min(count, start + STEP + visible + MARGIN),
    rowHeight,
  };
}
