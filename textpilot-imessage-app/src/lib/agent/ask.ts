import { describe } from "@/lib/sim/summary";
import type { World } from "@/lib/sim/types";
import { readSteps } from "./steps";
import type { AgentRequest, AgentResponse, AgentStep } from "./types";

/** Long enough for a model to think, short enough that nobody gives up on the dots. */
const PATIENCE = 12_000;

/** Off once the server has said there's no model, so an unconnected demo asks only once. */
let off = false;

export function requestFor(w: World, text: string): AgentRequest {
  const before = w.messages.filter((m) => m.kind !== "marker" && !(m.from === "me" && m.turn === w.turn));
  return {
    text,
    now: w.now,
    thread: before.slice(-12).map((m) => ({ from: m.from, text: describe(m, w.now).slice(0, 400) })),
    memories: w.memories.slice(-40).map((m) => ({ key: m.key, text: m.text })),
    events: w.events.filter((e) => e.status !== "cancelled" && e.end > w.now).slice(0, 20).map((e) => ({ title: e.title, start: e.start, end: e.end, place: e.place })),
    tasks: w.tasks.filter((t) => !t.done).slice(0, 20).map((t) => ({ title: t.title, due: t.due })),
    nudges: w.nudges.filter((n) => n.status === "scheduled" || n.status === "watching").slice(0, 20).map((n) => ({ title: n.title, at: n.at })),
  };
}

/** Asks the model behind /api/agent. Null means carry on with the built-in answer. */
export async function askModel(w: World, text: string): Promise<AgentStep[] | null> {
  if (off) return null;
  try {
    const res = await fetch("/api/agent", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(requestFor(w, text)),
      signal: AbortSignal.timeout(PATIENCE),
    });
    if (res.status === 404 || res.status === 501) off = true;
    if (!res.ok) return null;
    const body = (await res.json()) as AgentResponse;
    if (!body.ok) return null;
    if (body.steps === null) off = true;
    return readSteps(body.steps, w.now);
  } catch {
    return null;
  }
}
