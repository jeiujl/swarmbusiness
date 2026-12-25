"use client";

import { useEffect, useRef } from "react";

/** A Letter page at 96 dots to the inch. */
const PAGE_WIDTH = 816;

/** On a phone the sheet reflows by its own styles, so it is not shrunk as well. */
const DESK_CSS = `
:host{display:block;--quote-font:var(--font-public-sans)}
@media (min-width:701px){
.quote{width:${PAGE_WIDTH}px;zoom:var(--sheet-zoom,1)}
.page{box-shadow:var(--shadow-paper);border-radius:2px}
.page+.page{margin-top:24px}
}
@media (max-width:700px){.quote .page{padding-inline:20px}}`;

/**
 * The quote on screen, drawn by the same code and the same styles as the HTML
 * file. It lives in a shadow root, so the app's styles cannot change what the
 * customer will get, and shrinks as a whole when there is less room than a page.
 */
export function PaperSheet({ html }: { html: string }) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = host.current!;
    const root = element.shadowRoot ?? element.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${DESK_CSS}</style>${html}`;
  }, [html]);

  useEffect(() => {
    const element = host.current!;
    const fit = new ResizeObserver(([{ contentRect }]) => {
      element.style.setProperty("--sheet-zoom", String(Math.min(1, contentRect.width / PAGE_WIDTH)));
    });
    fit.observe(element);
    return () => fit.disconnect();
  }, []);

  return <div ref={host} className="mx-auto w-full max-w-[816px]" />;
}
