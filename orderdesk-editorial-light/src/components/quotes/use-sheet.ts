"use client";

import { useLayoutEffect, useRef, type RefObject } from "react";

/**
 * Shows a finished document inside the page. It goes into a shadow root, so the
 * app's styles cannot change what a customer will get, and is there before the
 * browser paints. `css` is for its place on the desk, not for its content.
 */
export function useSheet(html: string, css: string): RefObject<HTMLDivElement | null> {
  const host = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = host.current!;
    const root = element.shadowRoot ?? element.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${css}</style>${html}`;
  }, [html, css]);
  return host;
}
