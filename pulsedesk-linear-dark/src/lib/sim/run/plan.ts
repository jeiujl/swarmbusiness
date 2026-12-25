/** Everything about a run, worked out before its first millisecond. Playing it only reveals it. */

import type { SimKind, SimMessage, SimStepKey } from "@/lib/sim/types";
import { seededRandom } from "@/lib/utils";
import { conversation } from "./conversation";
import { type Scene, type SceneInput, setScene } from "./scene";
import { type StepWords, stepWords } from "./steps";
import { type Timing, timeline } from "./timeline";

export interface RunPlan {
  kind: SimKind;
  scene: Scene;
  /** How long the phone rang, in seconds. */
  rang: number;
  words: Record<SimStepKey, StepWords>;
  timing: Record<SimStepKey, Timing>;
  transcript: readonly SimMessage[];
  /** When the first text goes out. */
  firstTextMs: number;
  totalMs: number;
}

/** Four rings or so, then the voicemail nobody leaves. */
const SHORTEST_RING = 18;
const LONGEST_RING = 30;

/** The same input and seed always give the same run. */
export function planRun({ seed, ...input }: SceneInput & { seed: number }): RunPlan {
  const { kind } = input;
  const random = seededRandom(seed);
  const rang = SHORTEST_RING + Math.floor(random() * (LONGEST_RING - SHORTEST_RING + 1));
  const scene = setScene(input);
  const { steps: timing, totalMs } = timeline(kind, scene.topic.outcome, seed);
  const transcript = conversation(scene).map(({ from, body, step, at }, i) => ({
    id: String(i),
    from,
    body,
    atMs: Math.round(timing[step].atMs + timing[step].ms * at),
  }));
  const firstTextMs = transcript.find(({ from }) => from === "ai")?.atMs ?? totalMs;
  return { kind, scene, rang, words: stepWords(scene, rang), timing, transcript, firstTextMs, totalMs };
}

/** When a step is over, counted from the moment the lead arrived. */
export function endOf({ timing }: Pick<RunPlan, "timing">, key: SimStepKey): number {
  return timing[key].atMs + timing[key].ms;
}
