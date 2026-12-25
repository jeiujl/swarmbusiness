import { addDays, at, dayStart } from "@/lib/sim/clock";
import type { SimTime } from "@/lib/sim/types";
import type { Entry } from "./types";

// STUB: a handful of entries a day. The full sample history replaces this.

/** How far back the sample history goes. */
export const HISTORY_DAYS = 90;

const SAMPLES: Omit<Entry, "id" | "at" | "thread">[] = [
  { kind: "booking", status: "done", ask: "table for 2 tonight somewhere quiet", title: "Basil Street, table for 2", detail: "Thursday at 7:15 PM", people: ["Sam"], place: "Basil Street", approval: "yes", texts: 2 },
  { kind: "reminder", status: "done", ask: "remind me to water the plants when i get home", title: "Water the plants", people: [], approval: "not-needed", texts: 1 },
  { kind: "message", status: "declined", ask: "tell mei the deck is late", title: "Text to Mei Lin, not sent", people: ["Mei Lin"], approval: "no", texts: 2 },
  { kind: "split", status: "done", ask: "split this with ana", title: "Corner Slice, split with Ana", people: ["Ana"], place: "Corner Slice", amount: 4260, approval: "yes", texts: 2 },
  { kind: "watch", status: "done", ask: "tell me if the headphones go under $200", title: "Headphones dropped to $189", people: [], amount: 18900, saved: 6000, approval: "yes", texts: 2 },
  { kind: "briefing", status: "done", ask: "", title: "Morning briefing", people: [], approval: "not-needed", texts: 0, automation: "Morning briefing" },
];

/**
 * Everything handled in the 90 days before `base`, oldest first. Told relative to
 * `base`, like the seeded memories and events, so the story always leads up to
 * today. The same `base` always gives the same entries.
 */
export function history(base: SimTime): Entry[] {
  const entries: Entry[] = [];
  for (let d = HISTORY_DAYS; d >= 1; d--) {
    const day = addDays(dayStart(base), -d);
    for (let i = 0; i < (d % 7 < 2 ? 1 : 3); i++) {
      const s = SAMPLES[(d * 5 + i * 7) % SAMPLES.length];
      const t = at(day, 8 + ((d + i * 5) % 12), (d * 13 + i * 17) % 60);
      entries.push({ ...s, id: `${d}-${i}`, at: t, doneAt: t + 90_000, thread: [{ from: "me", at: t, text: s.ask }, { from: "pilot", at: t + 60_000, text: s.title }] });
    }
  }
  return entries.sort((a, b) => a.at - b.at);
}
