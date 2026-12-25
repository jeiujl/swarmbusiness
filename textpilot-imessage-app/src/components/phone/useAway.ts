"use client";

import { useEffect, useState } from "react";
import { useSim } from "@/lib/sim/store";
import { useUi } from "@/lib/ui";

/** Whether what floats at the bottom of the window should step aside: over the footer, or while something else needs the space. */
export function useAway(clear: number) {
  const sheet = useSim((s) => s.drawer.open);
  const layer = useUi((s) => s.palette || s.shortcuts);
  const [over, setOver] = useState(false);
  const [writing, setWriting] = useState(false);

  useEffect(() => {
    // The pages someone has left stay in the document, hidden, and the next one brings a footer of its own.
    const near = new Set<Element>();
    const watch = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) near[isIntersecting ? "add" : "delete"](target);
        setOver(near.size > 0);
      },
      { rootMargin: `0px 0px -${clear}px 0px` },
    );
    const look = () => document.querySelectorAll("footer").forEach((footer) => watch.observe(footer));
    const pages = new MutationObserver(look);
    pages.observe(document.body, { childList: true });
    look();
    return () => {
      watch.disconnect();
      pages.disconnect();
    };
  }, [clear]);

  // A field on the page brings the keyboard up, and this would sit on top of it.
  useEffect(() => {
    const look = () => {
      const at = document.activeElement;
      setWriting(at instanceof Element && at.matches('input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"], [type="submit"]), textarea') && !at.closest(".phone-app"));
    };
    // The next field has the focus only after this one has lost it.
    const later = () => setTimeout(look);
    document.addEventListener("focusin", look);
    document.addEventListener("focusout", later);
    return () => {
      document.removeEventListener("focusin", look);
      document.removeEventListener("focusout", later);
    };
  }, []);

  return { over, busy: sheet || layer, writing };
}
