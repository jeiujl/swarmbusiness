import { SCENARIO_ORDER, SCENARIOS } from "./data";
import type { Ask, Card, EventInput, MemoryInput, NudgeInput, ScenarioId, Step, Tapback, TaskInput, World } from "./types";

/* Small constructors, so a reply reads like a script. */

export const say = (text: string): Step => ({ do: "say", text });
export const card = (c: Card, key?: string): Step => ({ do: "card", card: c, key });
export const patch = (key: string, c: Record<string, unknown>): Step => ({ do: "patch", key, card: c });
export const react = (tapback: Tapback): Step => ({ do: "react", tapback });
export const wait = (ms: number): Step => ({ do: "wait", ms });
export const skip = (minutes: number): Step => ({ do: "skip", minutes });
export const remember = (memory: MemoryInput): Step => ({ do: "remember", memory });
export const setNudge = (nudge: NudgeInput): Step => ({ do: "nudge", nudge });
export const setEvent = (event: EventInput): Step => ({ do: "event", event });
export const setTask = (task: TaskInput): Step => ({ do: "task", task });
export const offer = (...options: string[]): Step => ({ do: "offer", options });
/** `again` keeps a question open that this reply didn't ask itself. */
export const ask = (a: Ask | null, again?: boolean): Step => (again ? { do: "ask", ask: a, again } : { do: "ask", ask: a });
export const played = (scenario: ScenarioId): Step => ({ do: "played", scenario });

/** For visitors who have tried all six presets and are still here. */
const MORE = [
  "What do you know about me?",
  "Remind me to call Mom at 6",
  "Tell Sam I’m running late",
  "What’s tomorrow look like?",
  "20% tip on 84",
  "My mom’s birthday is March 3",
  "Lunch with Ana tomorrow at 1",
];

/** The next presets the visitor hasn't tried, for when a thread wraps up. */
export function nextUp(w: World, just: ScenarioId | null, n = 2): string[] {
  const from = just ? SCENARIO_ORDER.indexOf(just) + 1 : 0;
  const presets = [...SCENARIO_ORDER.slice(from), ...SCENARIO_ORDER.slice(0, from)]
    .filter((id) => id !== just && !w.played.includes(id))
    .map((id) => SCENARIOS[id].text);
  if (presets.length >= n) return presets.slice(0, n);
  const said = new Set(w.log.flatMap((x) => (x.t === "text" ? [x.text] : [])));
  return [...presets, ...MORE.filter((x) => !said.has(x))].slice(0, n);
}

const NUMBER_WORDS = ["zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export const spell = (n: number) => NUMBER_WORDS[n] ?? String(n);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
