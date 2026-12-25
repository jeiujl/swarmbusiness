"use client";

import { useMemo } from "react";
import { useFill, useVertical } from "@/lib/store";
import { usePresentation } from "./store";
import { type Track, trackFor, withWords } from "./track";

/** The current track in the words of the current industry, with the prospect's name filled in. */
export function useTrack(): Track {
  const vertical = useVertical();
  const fill = useFill();
  const trackId = usePresentation((state) => state.trackId);
  return useMemo(
    () => withWords(trackFor(trackId, vertical), (text) => fill(text)),
    [trackId, vertical, fill],
  );
}
