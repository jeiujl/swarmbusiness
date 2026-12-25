"use client";

import { useState } from "react";
import { SheetMessage } from "@/components/shell/blank-sheet";
import { Button } from "@/components/ui";
import { useDataStore, useUiStore } from "@/lib/state";

/** Takes the place of a page that failed. The header stays, so the other pages are still in reach. */
export default function PageError({ retry }: { error: unknown; retry: () => void }) {
  const resetToDemo = useDataStore((state) => state.resetToDemo);
  const clearSelection = useUiStore((state) => state.clearSelection);
  const [busy, setBusy] = useState(false);

  async function startOver() {
    setBusy(true);
    clearSelection();
    try {
      await resetToDemo();
    } finally {
      setBusy(false);
      retry();
    }
  }

  return (
    <SheetMessage
      title="This page stopped working"
      actions={
        <>
          <Button variant="primary" disabled={busy} onClick={retry}>
            Try again
          </Button>
          <Button disabled={busy} onClick={startOver}>
            Start over
          </Button>
        </>
      }
    >
      Try again. If it stops again, start over. That clears your selection and any imported data,
      and keeps your shortlist.
    </SheetMessage>
  );
}
