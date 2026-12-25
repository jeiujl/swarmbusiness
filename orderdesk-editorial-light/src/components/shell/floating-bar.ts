/**
 * Holds a bar with what is selected or not saved over the end of a page. Put
 * data-floating-bar on it too: then the page scrolls whatever takes the focus to
 * above the bar, and notices stand above it (both in app-shell.tsx). Its own
 * controls need no such room, so theirs is taken back.
 */
export const FLOATING_BAR =
  "pointer-events-none sticky bottom-5 mt-4 flex justify-center [&_button]:-scroll-mb-20 max-sm:[&_button]:-scroll-mb-36";
