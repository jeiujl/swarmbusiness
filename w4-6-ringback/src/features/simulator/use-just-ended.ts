"use client";

import { useState } from "react";
import { usePlayback } from "./playback";

/**
 * True once a call has ended with this screen open, until it is played again. A call that was already
 * over when somebody walked in did not just end, so its stamp and its ticket hold still.
 */
export function useJustEnded(): boolean {
  const over = usePlayback((state) => state.status === "done");
  const [foundOver, setFoundOver] = useState(over);
  if (foundOver && !over) setFoundOver(false);
  return over && !foundOver;
}
