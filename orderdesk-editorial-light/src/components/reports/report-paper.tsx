"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useSheet } from "@/components/quotes/use-sheet";

const DESK_CSS = ":host{display:block;--sheet-font:var(--font-public-sans)}";

const linkIn = (event: Event) =>
  event.composedPath().find((target): target is HTMLAnchorElement => target instanceof HTMLAnchorElement);

/**
 * The report on the desk, drawn by the same code and the same styles as the
 * HTML file. Its links lead to the quotes behind a number, without loading the
 * app again.
 */
export function ReportPaper({ html }: { html: string }) {
  const host = useSheet(html, DESK_CSS);
  const router = useRouter();

  useEffect(() => {
    const element = host.current!;
    const follow = (event: MouseEvent) => {
      const href = linkIn(event)?.getAttribute("href");
      const elsewhere = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
      if (!href?.startsWith("/") || elsewhere) return;
      event.preventDefault();
      router.push(href);
    };
    element.addEventListener("click", follow);
    return () => element.removeEventListener("click", follow);
  }, [host, router]);

  return <div ref={host} className="print-sheet [page:report] mx-auto w-full max-w-[816px] rounded-sheet bg-paper shadow-paper" />;
}
