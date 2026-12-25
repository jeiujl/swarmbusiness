"use client";

import { useSearchParams } from "next/navigation";
import { useLayoutEffect, useState } from "react";
import type { Scenario } from "@/lib/types";
import { clearRun, usePlayback } from "./playback";

const PARAM = "scenario";

/** The address bar itself. React hears about a change to it a moment later. */
const addressNow = () => new URLSearchParams(window.location.search).get(PARAM);

/**
 * Which call is on the stand: the one that is loaded, then the one picked here or asked for by
 * `?scenario=`, then the first. A call this shop does not have is ignored. Nothing here ever starts a
 * run. Needs a Suspense boundary, because it reads the address.
 */
export function usePickedCall(scenarios: readonly Scenario[]): {
  scenario: Scenario | undefined;
  pick: (id: string) => void;
} {
  const asked = useSearchParams().get(PARAM);
  const loaded = usePlayback((state) => state.scenarioId);

  const [picked, setPicked] = useState(asked);
  const [lastAsked, setLastAsked] = useState(asked);
  if (asked !== lastAsked) {
    setLastAsked(asked);
    setPicked(asked);
  }

  const find = (id: string | null) => scenarios.find((scenario) => scenario.id === id);

  // Somebody followed a link to one call while another was still loaded. The link wins. Picking from
  // the list never gets here: it writes the address in the same breath as it clears the run.
  const linkedElsewhere =
    loaded !== null && asked !== null && asked !== loaded && find(asked) !== undefined;
  useLayoutEffect(() => {
    if (linkedElsewhere && addressNow() === asked) clearRun();
  }, [linkedElsewhere, asked]);

  return {
    scenario: find(loaded) ?? find(picked) ?? scenarios[0],
    pick(id) {
      if (id === loaded) return;
      clearRun();
      setPicked(id);
      const url = new URL(window.location.href);
      url.searchParams.set(PARAM, id);
      window.history.replaceState(null, "", url);
    },
  };
}
