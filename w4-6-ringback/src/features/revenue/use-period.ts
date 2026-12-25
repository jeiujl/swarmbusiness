"use client";

import { useSearchParams } from "next/navigation";
import { useMemo } from "react";
import { periodsFor, readPeriod, type ReportPeriod } from "@/lib/period";
import type { DayKey, ResolvedCall } from "@/lib/types";

const PARAM = "days";

/** Keeps the period when going from the dashboard to the report and back. */
export function withPeriod(path: string, days: ReportPeriod): string {
  return `${path}?${PARAM}=${days}`;
}

/**
 * The period on screen. It lives in the address, so a link to last week opens on last week. Needs a
 * Suspense boundary, or the page stops being static.
 */
export function usePeriod(calls: readonly ResolvedCall[], today: DayKey) {
  const asked = useSearchParams().get(PARAM);
  const offered = useMemo(() => periodsFor(calls, today), [calls, today]);

  const choose = (days: ReportPeriod) => {
    const url = new URL(window.location.href);
    url.searchParams.set(PARAM, String(days));
    window.history.replaceState(null, "", url);
  };

  return { days: readPeriod(asked, offered), offered, choose };
}
