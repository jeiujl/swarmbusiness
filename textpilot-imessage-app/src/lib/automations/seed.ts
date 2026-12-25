import { addDays, at } from "@/lib/sim/clock";
import type { SimTime } from "@/lib/sim/types";
import type { Automation } from "./types";

// STUB: a few examples. The full sample set replaces this.
export function seedAutomations(base: SimTime): Automation[] {
  return [
    {
      id: "auto-briefing", name: "Morning briefing", on: true, seeded: true, createdAt: addDays(base, -58),
      trigger: { type: "time", repeat: "weekdays", minute: 7 * 60 }, conditions: [], actions: [{ type: "briefing" }], approval: "never",
      runs: [{ id: "run-1", at: at(base, 7), outcome: "done", note: "Sent at 7 AM" }],
    },
    {
      id: "auto-late", name: "Tell people when I’m running late", on: true, seeded: true, createdAt: addDays(base, -31),
      trigger: { type: "event", match: "with-people", offset: -5 }, conditions: [{ type: "weekdays" }],
      actions: [{ type: "message", to: "Whoever I’m meeting", via: "text", text: "Running about ten minutes behind. Sorry!" }], approval: "always", runs: [],
    },
  ];
}
