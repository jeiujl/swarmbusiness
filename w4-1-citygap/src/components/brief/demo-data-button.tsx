"use client";

import { useState } from "react";
import { Button } from "@/components/ui";
import { useDataStore } from "@/lib/state";

/** The way out of an import that cannot be shown. The store reports it when that fails too. */
export function DemoDataButton() {
  const resetToDemo = useDataStore((state) => state.resetToDemo);
  const [busy, setBusy] = useState(false);

  async function returnToDemo() {
    setBusy(true);
    await resetToDemo();
    setBusy(false);
  }

  return (
    <Button disabled={busy} onClick={() => void returnToDemo()}>
      Return to demo data
    </Button>
  );
}
