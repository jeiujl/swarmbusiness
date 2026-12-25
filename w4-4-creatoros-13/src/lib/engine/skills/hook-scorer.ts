import { HOOK_RUBRIC } from "../rubrics";
import type { HookInput, HookReport, Score, VoiceProfile } from "../types";

// STUB: replaced by the Voice & Writing Engine.

/** Scores any opening line. `voice` is optional so competitor hooks can be scored too. */
export function scoreHook(_text: string, _voice?: VoiceProfile): Score {
  return {
    total: 0,
    lines: HOOK_RUBRIC.map((line) => ({
      id: line.id,
      label: line.label,
      max: line.max,
      earned: 0,
      checks: line.checks.map((check) => ({ ...check, earned: 0, note: "" })),
    })),
  };
}

/** The opening move a hook uses: an id from `HOOK_FORMULAS`. */
export function classifyHook(_text: string): string {
  return "claim-on-trial";
}

export function rankHooks(_input: HookInput): HookReport {
  return { hooks: [], verdict: "" };
}
