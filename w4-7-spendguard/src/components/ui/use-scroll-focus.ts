"use client";

import { type RefObject, useEffect, useState } from "react";

const FOCUSABLE = ":is(a[href], button, input, select, textarea, summary, [tabindex]):not(:disabled)";

/**
 * The `tabIndex` for an area that scrolls. With nothing inside to focus, the area itself has to take the focus, or the
 * keyboard cannot scroll it. Chrome and Firefox arrange this on their own. Safari does not.
 */
export function useScrollFocus(area: RefObject<HTMLElement | null>): 0 | undefined {
  const [needed, setNeeded] = useState(false);

  // After every render, because what is inside may have changed.
  useEffect(() => {
    const check = () => {
      const element = area.current;
      if (element) setNeeded(scrolls(element) && !element.querySelector(FOCUSABLE));
    };
    check();
    window.addEventListener("resize", check);
    return () => window.removeEventListener("resize", check);
  });

  return needed ? 0 : undefined;
}

/** Whether there is more in it than it shows, and it is what scrolls. On a phone that is often the page instead. */
function scrolls(element: HTMLElement): boolean {
  const { overflowX, overflowY } = getComputedStyle(element);
  return (
    (overflowY === "auto" && element.scrollHeight > element.clientHeight) ||
    (overflowX === "auto" && element.scrollWidth > element.clientWidth)
  );
}
