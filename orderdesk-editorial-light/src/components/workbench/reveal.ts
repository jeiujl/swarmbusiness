"use client";

import { useEffect } from "react";
import { announce } from "@/components/ui";
import { plural } from "@/lib/format";
import { useReducedMotion } from "@/lib/hooks";
import { readinessLabel } from "@/lib/labels";
import { STAGES, useDesk, type OpenOrder } from "@/lib/store";

/**
 * Time each stage stays on screen. The engine is long done by then; this is how
 * fast a person can follow what it did.
 */
const PACE_MS = [900, 620, 480, 560, 520];

/** The first line that wants an answer, else the first line. */
const firstToSee = ({ order }: OpenOrder): string | null =>
  (order.lines.find((line) => line.leftOff || (!line.ready && !line.removed)) ?? order.lines[0])?.id ?? null;

/** Shows the engine's work stage by stage, then hands over to the person with the right line lit. */
export function useReveal(open: OpenOrder | null) {
  const stage = useDesk((s) => s.stage);
  const calm = useReducedMotion();
  const docId = open?.doc.id;
  const running = docId !== undefined && stage < STAGES.length;
  // With no lines there is nothing to show once the page has been read.
  const done = open?.order.lines.length === 0 && stage > 0;

  useEffect(() => {
    if (!running) return;
    const { advance, skip } = useDesk.getState();
    if (calm || done) return skip();
    const timer = window.setTimeout(advance, PACE_MS[stage]);
    return () => window.clearTimeout(timer);
  }, [running, stage, calm, done, docId]);

  useEffect(() => {
    if (!open || running) return;
    const { activeLineId, setActiveLine } = useDesk.getState();
    if (activeLineId === null) setActiveLine(firstToSee(open));
    // Only on arriving at a document, or at the end of its reveal.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, running]);

  useEffect(() => {
    if (!open || !running) return;
    // Runs when the reveal ends, however it ended.
    return () => {
      const { docId: onBench, stage: reached } = useDesk.getState();
      if (onBench !== open.doc.id || reached < STAGES.length) return;
      announce(`${plural(open.order.lines.length, "line")} read. ${readinessLabel(open.readiness)}.`);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [docId, running]);
}
