/*
 * High contrast mode repaints every background, which would leave bars and swatches blank. They keep
 * their own colors there, on their own paper, because a dark mark on the system's black is lost.
 */

/** For the element around the marks of a chart. */
export const PLOT = "forced-color-adjust-none forced-colors:bg-paper";

/** For the small square or line beside a label. */
export const SWATCH =
  "forced-color-adjust-none forced-colors:outline-2 forced-colors:outline-paper forced-colors:outline-solid";
