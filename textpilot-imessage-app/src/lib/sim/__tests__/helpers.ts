import { FALLBACK_BASE } from "../clock";
import { SCENARIOS } from "../data";
import { step } from "../simulate";
import { describe as inWords } from "../summary";
import type { Card, CardKind, ScenarioId, SimTime, World } from "../types";
import { createWorld } from "../world";

/** Text the assistant a few things in a row. A scenario id sends that preset. */
export function chat(texts: (string | { play: ScenarioId })[], base: SimTime = FALLBACK_BASE): World {
  return texts.reduce<World>((w, x) => {
    return typeof x === "string" ? step(w, { t: "text", text: x }) : step(w, { t: "text", text: SCENARIOS[x.play].text, scenario: x.play });
  }, createWorld(base));
}

export const play = (id: ScenarioId) => ({ play: id });

/** What the assistant said and showed since the visitor's last text. */
export function lastReply(w: World): string {
  return w.messages
    .filter((m) => m.turn === w.turn && m.from === "pilot")
    .map((m) => inWords(m, w.now))
    .join("\n");
}

export function lastCard<K extends CardKind>(w: World, kind: K): Extract<Card, { kind: K }> {
  const m = w.messages.findLast((x) => x.kind === "card" && x.card.kind === kind);
  if (m?.kind !== "card") throw new Error(`No ${kind} card in the thread`);
  return m.card as Extract<Card, { kind: K }>;
}

/** Seven consecutive days, so anything about weekdays is checked on each of them. */
export const WEEK: SimTime[] = Array.from({ length: 7 }, (_, i) => FALLBACK_BASE + i * 86_400_000);
