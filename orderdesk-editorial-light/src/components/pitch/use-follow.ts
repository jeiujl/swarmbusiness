"use client";

import { useEffect } from "react";
import { selectLine } from "@/components/workbench/bench";
import type { Status } from "@/lib/pitch-board";
import { useDesk } from "@/lib/store";
import { pageOf, useStage, type Wanted } from "./director";
import { bring, face, find, lineOf } from "./targets";

/** A page can take a while the first time it is opened. */
const PAGE_MS = 20_000;
/** Something on an open page should not. */
const PLACE_MS = 4_000;
const LOOK_EVERY_MS = 50;

/** Looks until something is there. Null when time is up or nobody waits for it any more. */
async function until<T>(look: () => T | null | false, ms: number, signal: AbortSignal): Promise<T | null> {
  const last = Date.now() + ms;
  while (!signal.aborted) {
    const found = look();
    if (found) return found;
    if (Date.now() > last) return null;
    await new Promise((resolve) => window.setTimeout(resolve, LOOK_EVERY_MS));
  }
  return null;
}

/**
 * Lights the line of a step the moment its request is on the bench. Any later,
 * and the workbench has already lit the first line that wants an answer.
 */
function lightAtOnce({ path, at }: Wanted, signal: AbortSignal) {
  const line = lineOf(at);
  if (!line) return;
  const light = () => {
    const { docId, setActiveLine } = useDesk.getState();
    if (path === `/rfq/${docId}`) setActiveLine(line);
  };
  light();
  const stop = useDesk.subscribe((now, before) => {
    if (now.docId !== before.docId) light();
  });
  signal.addEventListener("abort", stop);
}

async function arrive({ path, at }: Wanted, signal: AbortSignal) {
  const say = (status: Status) => {
    if (!signal.aborted) useStage.setState({ status });
  };
  if (!(await until(() => window.location.pathname === pageOf(path), PAGE_MS, signal))) return say("missing");
  if (!at) return say("there");

  face(at);
  const place = await until(() => find(at), PLACE_MS, signal);
  if (signal.aborted) return;
  // Without the alert there is still the line it was on.
  const line = lineOf(at);
  if (line) selectLine(line);
  if (place) bring(place);
  say(place ? "there" : "missing");
}

/** Waits for the page a step wants, brings the right part of it into view, and says how that went. */
export function useFollow() {
  const wanted = useStage((s) => s.wanted);
  useEffect(() => {
    if (!wanted) return;
    const job = new AbortController();
    lightAtOnce(wanted, job.signal);
    void arrive(wanted, job.signal);
    return () => job.abort();
  }, [wanted]);
}
