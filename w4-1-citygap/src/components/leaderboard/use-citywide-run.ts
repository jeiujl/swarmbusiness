"use client";

import { useEffect, useState } from "react";
import type { CityModel } from "@/lib/engine";
import { useDataStore } from "@/lib/state";

/**
 * Simulates every storefront when that has not been done yet. A run that the map started is joined,
 * not repeated.
 */
export function useCitywideRun(model: CityModel) {
  const done = useDataStore((state) => state.batch.status === "done");
  const runBatch = useDataStore((state) => state.runBatch);
  const [failedFor, setFailedFor] = useState<CityModel | null>(null);
  const failed = failedFor === model;

  useEffect(() => {
    if (!done && !failed) runBatch().catch(() => setFailedFor(model));
  }, [model, done, failed, runBatch]);

  return { done, failed, retry: () => setFailedFor(null) };
}
