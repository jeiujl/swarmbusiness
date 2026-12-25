import { fromLocal } from "@/lib/time";
import type { Company } from "@/lib/types";

/** A fictional freight company of about 340 people. No real company of this name turned up in a web search. */
export const COMPANY: Company = {
  name: "Marrowby Freight",
  timeZone: "America/New_York",
  timeZoneLabel: "ET",
  fxToUsd: { USD: 1, EUR: 1.08, GBP: 1.27, CAD: 0.73 },
};

/** Thursday, December 17, 2026, 10:40 AM ET. The demo always opens here, so every run is identical. */
export const DEMO_NOW = fromLocal("2026-12-17 10:40");
