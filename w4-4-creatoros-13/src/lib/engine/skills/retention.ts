import { countWords, draftId, speakingSeconds } from "../text";
import type { RetentionInput, RetentionPass, RetentionReport } from "../types";

// STUB: replaced by the Audit & Drafts Engine.
export function editForRetention({ script }: RetentionInput): RetentionReport {
  const pass: RetentionPass = {
    text: script,
    lines: [],
    seconds: speakingSeconds(script),
    words: countWords(script),
    watchThrough: 1,
  };
  return { id: draftId("retention", script), before: pass, after: pass, cuts: [], summary: "" };
}
