"use client";

import { useState } from "react";
import { BlankSheet, SheetMessage } from "@/components/shell/blank-sheet";
import { Button, toast } from "@/components/ui";
import { useDataStore } from "@/lib/state";

/** The sheet and its margins before anything is drawn, in the places they will have. */
export function LoadingSheet() {
  return (
    <>
      <div className="w-62.5 shrink-0 border-r border-rule-strong max-lg:hidden" />
      <BlankSheet>
        <div className="px-3 pt-2 pb-3 md:w-79 lg:max-w-79">
          <div role="status">
            <p className="font-serif text-heading font-semibold">Drawing the map</p>
            <p className="text-caption text-ink-2">Modeling every neighborhood and storefront</p>
          </div>
          <div aria-hidden="true" className="mt-3 h-1.75 overflow-hidden border border-ink">
            <div className="loading-rule h-full bg-ink forced-colors:bg-[CanvasText]" />
          </div>
        </div>
      </BlankSheet>
      <div className="w-82.5 shrink-0 border-l border-rule-strong max-lg:w-75 max-md:hidden" />
    </>
  );
}

/** A dataset that cannot be shown fails again on every visit, so there is a way back to the demo. */
export function FailedSheet() {
  const init = useDataStore((state) => state.init);
  const resetToDemo = useDataStore((state) => state.resetToDemo);
  const [busy, setBusy] = useState(false);

  async function returnToDemo() {
    setBusy(true);
    try {
      await resetToDemo();
    } catch {
      toast("The demo data did not load. Check your connection and try again.", { tone: "error" });
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetMessage
      as="h2"
      title="The map could not be drawn"
      actions={
        <>
          <Button variant="primary" disabled={busy} onClick={init}>
            Try again
          </Button>
          <Button disabled={busy} onClick={returnToDemo}>
            Return to demo data
          </Button>
        </>
      }
    >
      The data did not load. Check your connection and try again. If you imported this data, you can
      return to the demo.
    </SheetMessage>
  );
}
