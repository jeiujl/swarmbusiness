"use client";

import { useUi } from "@/lib/store";

/** STUB: agent 5 builds the real overlay. Renders nothing unless presenting. */
export function PresenterOverlay() {
  const presenting = useUi((state) => state.presenting);
  if (!presenting) return null;
  return (
    <aside
      data-testid="presenter-overlay"
      aria-label="Presenter"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-raised p-4"
    >
      Stub presenter overlay
    </aside>
  );
}
