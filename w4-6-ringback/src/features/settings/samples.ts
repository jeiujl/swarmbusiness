import type { Trade } from "@/lib/types";

export interface SampleText {
  label: string;
  text: string;
}

/**
 * Texts to try on the emergency words, one of each kind: an emergency, a word the caller rules out, and
 * one with nothing in it. Spelled the way people thumb them in.
 */
export const SAMPLE_TEXTS: Readonly<Record<Trade, readonly [SampleText, ...SampleText[]]>> = {
  plumbing: [
    { label: "Burst pipe", text: "pipe burst under the sink, water everywhere" },
    { label: "Clogged toilet", text: "toilet’s clogged but its not overflowing" },
    { label: "Dripping tap", text: "kitchen tap drips all night" },
  ],
  hvac: [
    { label: "No heat", text: "no heat since this morning, baby in the house" },
    { label: "Loud furnace", text: "furnace is loud but no gas smell" },
    { label: "Tune-up", text: "want a tune-up before the cold hits" },
  ],
  roofing: [
    { label: "Wet ceiling", text: "water dripping through the bedroom ceiling" },
    { label: "Loose shingles", text: "found shingles on the lawn, no leaks so far" },
    { label: "New roof", text: "how much for a new roof on a bungalow" },
  ],
  electrical: [
    { label: "Sparks", text: "panel is sparking and it smells like burning" },
    { label: "Flickering lights", text: "lights flicker but no burning smell" },
    { label: "Pot lights", text: "need four pot lights in the kitchen" },
  ],
  restoration: [
    { label: "Wet basement", text: "basement is flooding and it wont stop" },
    { label: "Ceiling stain", text: "stain on the ceiling, its not dripping" },
    { label: "Drying a carpet", text: "how long does drying out a carpet take" },
  ],
};
