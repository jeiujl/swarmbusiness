"use client";

import { Button } from "@/components/ui";
import { useDataStore } from "@/lib/state";

/**
 * Shown when no city could be loaded. A saved import that cannot be modeled fails again on every
 * visit, so there is a way back to the demo.
 */
export function DatasetError({ message }: { message: string }) {
  const init = useDataStore((state) => state.init);
  const resetToDemo = useDataStore((state) => state.resetToDemo);
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-start gap-4 p-6 pt-16">
      <h1 className="text-heading">The dataset did not load</h1>
      <p className="text-body text-ink-2">{message}</p>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={() => void init()}>
          Try again
        </Button>
        <Button onClick={() => void resetToDemo()}>Return to demo data</Button>
      </div>
    </div>
  );
}
