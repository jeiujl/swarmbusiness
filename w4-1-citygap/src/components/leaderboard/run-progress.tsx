"use client";

import { Button } from "@/components/ui";
import * as format from "@/lib/format";
import { useDataStore } from "@/lib/state";

/** The blank schedule while the citywide run fills it: one rule for every row to come. */
export function RunProgress() {
  const done = useDataStore((state) => state.batch.done);
  const total = useDataStore((state) => state.batch.total);
  const share = total > 0 ? done / total : 0;
  return (
    <div className="flex-1 border-t border-ink">
      <div
        role="progressbar"
        aria-label="Simulating storefronts"
        aria-valuemin={0}
        aria-valuemax={total}
        aria-valuenow={done}
        className="-mt-px h-1"
      >
        <div className="h-full bg-signal" style={{ width: `${share * 100}%` }} />
      </div>
      <p className="px-4 pt-5 text-ink-2 xl:px-6">
        <span className="figure text-ink">{format.integer(done)}</span> of{" "}
        <span className="figure text-ink">{format.integer(total)}</span> storefronts simulated
      </p>
      <BlankRows />
    </div>
  );
}

export function BlankRows() {
  return (
    <div
      aria-hidden="true"
      className="h-[calc(100dvh-24rem)] min-h-60 bg-[linear-gradient(to_bottom,transparent_calc(100%-1px),var(--rule-soft)_calc(100%-1px))] bg-size-[100%_3rem]"
    />
  );
}

export function RunFailed({ onRetry }: { onRetry: () => void }) {
  const resetToDemo = useDataStore((state) => state.resetToDemo);
  return (
    <section
      role="alert"
      className="flex max-w-xl flex-col items-start gap-4 border-t border-ink px-4 py-14 xl:px-6"
    >
      <div>
        <h2 className="text-heading">The simulation stopped before it was done</h2>
        <p className="mt-1.5 text-body text-ink-2">
          One of the storefronts in this dataset could not be simulated.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Button variant="primary" onClick={onRetry}>
          Try again
        </Button>
        <Button onClick={() => void resetToDemo()}>Return to demo data</Button>
      </div>
    </section>
  );
}
