"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/components/ui";
import { useUiStore } from "@/lib/state";
import { usePanelFocus } from "./use-panel-focus";

/** The notes beside the map. A tab on its edge folds it away for a full-width map. */
export function SidePanel({
  contentKey,
  wide,
  children,
}: {
  /** Changes with what is shown, so that new content starts at the top. */
  contentKey: string;
  /** Room for a neighborhood or a storefront instead of the overview. */
  wide: boolean;
  children: ReactNode;
}) {
  const open = useUiStore((state) => state.panelOpen);
  const setOpen = useUiStore((state) => state.setPanelOpen);
  const content = usePanelFocus(contentKey);
  const Chevron = open ? ChevronRight : ChevronLeft;
  return (
    <aside
      aria-label="Details"
      className={cn(
        "relative shrink-0 bg-paper",
        open && "border-l border-rule-strong",
        open && (wide ? "w-[clamp(23.75rem,32vw,30rem)] max-lg:w-90" : "w-82.5 max-lg:w-75"),
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Hide the details" : "Show the details"}
        title={open ? "Hide the details" : "Show the details"}
        onClick={() => setOpen(!open)}
        className="absolute top-1/2 right-full z-10 flex h-14 w-6 -translate-y-1/2 items-center justify-center rounded-l-sm border border-r-0 border-rule-strong bg-paper text-ink-2 transition-colors duration-100 hover:bg-raised hover:text-ink"
      >
        <Chevron size={15} aria-hidden="true" />
      </button>
      <div
        ref={content}
        key={contentKey}
        hidden={!open}
        tabIndex={-1}
        className="scroll-quiet @container relative h-full overflow-y-auto overscroll-contain focus-visible:-outline-offset-2"
      >
        {children}
      </div>
    </aside>
  );
}
