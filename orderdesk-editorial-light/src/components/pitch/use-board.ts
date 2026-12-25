"use client";

import { usePathname } from "next/navigation";
import { useMemo } from "react";
import { linkTo } from "@/components/roi/calculator";
import type { Roi } from "@/components/roi/roi-state";
import { useAsks } from "@/lib/asks";
import { useInbox } from "@/lib/inbox";
import type { Live } from "@/lib/pitch";
import { boardOf, filledFrom, type Board, type Values } from "@/lib/pitch-board";
import { stepsFor } from "@/lib/pitch-tracks";
import { useDesk } from "@/lib/store";
import { pageOf, useStage } from "./director";
import { useOwn, usePitch } from "./pitch-state";

/** The notes as they stand now: the script with today's figures and whatever was filled in. null until the desk is read. */
export function useBoard(roi: Roi): Board | null {
  const show = usePitch();
  const own = useOwn();
  const { cast, wanted, status } = useStage();
  const pathname = usePathname();
  const rows = useInbox(true);
  const { asks } = useAsks();
  const work = useDesk((s) => s.work);
  const quotes = useDesk((s) => s.quotes);

  return useMemo(() => {
    const { phase, track, stepId, before, who, when, clock, notes } = show;
    if (!cast || phase === "off") return null;

    const { inputs, company, isEdited } = roi;
    const values: Values = {
      ...own,
      who,
      when,
      company,
      requests: isEdited("requestsPerDay") ? inputs.requestsPerDay : null,
      price: inputs.monthlyPrice,
    };
    // Only what the show filed itself. The sample may have been quoted before.
    const docId = cast.final?.docId;
    const quoteId = docId && before && docId in before.work ? work[docId]?.quoteId : null;
    const quote = quoteId ? quotes.find(({ id }) => id === quoteId) : null;
    const live: Live = {
      quote: quote ? { id: quote.id, total: quote.totals.total, seconds: quote.approval.seconds } : null,
      todo: rows.filter(({ owner, standing }) => owner === cast.rep.id && standing === "todo").length,
      waiting: asks.filter(({ exception }) => exception.status === "waiting").length,
      inputs,
      volumeKnown: values.requests !== null,
      filled: filledFrom(values),
    };

    return boardOf({
      phase,
      track,
      stepId,
      cast,
      steps: stepsFor(track, cast),
      live,
      status: status !== "moving" && wanted && pageOf(wanted.path) !== pathname ? "away" : status,
      values,
      requestsGuess: roi.defaults.inputs.requestsPerDay,
      clock,
      notes,
      link: linkTo(roi),
      worked: (id) => (before && id in before.work ? before.work[id] !== null : work[id] !== undefined),
      left: phase === "prep" && stepId && clock.startedAt !== null ? { stepId, clock } : null,
      used: roi.changed || company !== "" || inputs.monthlyPrice !== null,
    });
  }, [show, own, cast, wanted, status, pathname, roi, rows, asks, work, quotes]);
}
