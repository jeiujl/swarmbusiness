"use client";

import { useEffect, useRef } from "react";

/**
 * Watches the page on behalf of the bar: whether anything is underneath it, and
 * whether something marked `data-solid` is on screen. That part of the page has a
 * solid button of its own, and there is only ever one in view, so the bar's steps
 * back. The answers are attributes, so scrolling never renders anything.
 */
export function NavWatch() {
  const top = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const bar = document.getElementById("nav");
    const mark = top.current;
    if (!bar || !mark) return;

    const edge = new IntersectionObserver(([entry]) => {
      bar.dataset.over = String(!entry.isIntersecting);
    });
    edge.observe(mark);

    const visible = new Set<Element>();
    const solids = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          if (isIntersecting) visible.add(target);
          else visible.delete(target);
        }
        bar.dataset.quiet = String(visible.size > 0);
      },
      { rootMargin: "-52px 0px 0px" },
    );
    document.querySelectorAll("[data-solid]").forEach((el) => solids.observe(el));

    return () => {
      edge.disconnect();
      solids.disconnect();
    };
  }, []);

  return <span ref={top} aria-hidden="true" className="absolute top-0 left-0 h-2 w-px" />;
}
