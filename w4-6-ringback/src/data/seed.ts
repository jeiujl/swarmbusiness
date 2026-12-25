import type { CallEvent, DayKey, Job, Shop } from "@/lib/types";

export interface Seed {
  calls: CallEvent[];
  jobs: Job[];
}

/** Demo history for a shop, placed relative to `demoDay`. */
export function buildSeed(shop: Shop, demoDay: DayKey): Seed {
  void shop;
  void demoDay;
  return { calls: [], jobs: [] };
}
