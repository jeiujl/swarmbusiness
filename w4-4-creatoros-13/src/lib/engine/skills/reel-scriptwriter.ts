import { draftId } from "../text";
import type { ReelInput, ReelScript } from "../types";

// STUB: replaced by the Voice & Writing Engine.
export function writeReel({ brief, seconds }: ReelInput): ReelScript {
  return {
    id: draftId("reel", brief.topic),
    title: brief.topic,
    beats: [],
    seconds: 0,
    targetSeconds: seconds,
    words: 0,
    caption: "",
    hashtags: [],
    usedPhrases: [],
    notes: [],
  };
}

/** The whole script as one block of spoken text. */
export function spokenText(script: ReelScript): string {
  return script.beats.map((beat) => beat.spoken).join(" ");
}
