import type { World } from "@/lib/sim/types";
import { history } from "./history";
import { liveEntries } from "./live";
import type { Entry } from "./types";

export * from "./types";
export { history, HISTORY_DAYS } from "./history";
export { liveEntries } from "./live";
export { filterEntries, matches, minutesByHand, summarise, TIME_BY_HAND } from "./stats";

let sample: { base: number; entries: Entry[] } | undefined;

/** The sample history plus everything from this visit, oldest first. */
export function allEntries(world: World): Entry[] {
  if (sample?.base !== world.base) sample = { base: world.base, entries: history(world.base) };
  return [...sample.entries, ...liveEntries(world)];
}
