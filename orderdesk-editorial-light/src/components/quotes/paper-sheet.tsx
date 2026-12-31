"use client";

import { useLayoutEffect } from "react";
import { useSheet } from "./use-sheet";

/** A Letter page at 96 dots to the inch. */
const PAGE_WIDTH = 816;

/** On a phone the sheet reflows by its own styles, so it is not shrunk as well. */
const DESK_CSS = `
:host{display:block;--quote-font:var(--font-public-sans)}
@media screen and (min-width:701px){
.quote{width:${PAGE_WIDTH}px;zoom:var(--sheet-zoom,1)}
.page{box-shadow:var(--shadow-paper);border-radius:2px}
.page+.page{margin-top:24px}
}
@media screen and (max-width:700px){.quote .page{padding-inline:20px}}
@media print{
.quote{zoom:1;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.quote .page{height:791pt;margin:0;box-shadow:none;border-radius:0;break-after:page;break-inside:avoid}
.quote .page.last{break-after:auto}
}`;

/**
 * The quote on screen, drawn by the same code and the same styles as the HTML
 * file. It shrinks as a whole when there is less room than a page.
 */
export function PaperSheet({ html }: { html: string }) {
  const host = useSheet(html, DESK_CSS);

  useLayoutEffect(() => {
    const element = host.current!;
    const fit = (width: number) =>
      element.style.setProperty("--sheet-zoom", String(Math.min(1, width / PAGE_WIDTH)));
    // Once now, before anything is painted, and then whenever the room changes.
    fit(element.clientWidth);
    const room = new ResizeObserver(([{ contentRect }]) => fit(contentRect.width));
    room.observe(element);
    return () => room.disconnect();
  }, [host]);

  return <div ref={host} className="print-sheet [page:quote] mx-auto w-full max-w-[816px]" />;
}
