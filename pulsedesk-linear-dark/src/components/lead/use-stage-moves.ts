"use client";

import { useCallback, useState } from "react";
import { toast } from "@/components/ui";
import { latency, money } from "@/lib/format";
import { usePulse, useVertical, verticalOfLead } from "@/lib/store";
import type { Lead, StageKey } from "@/lib/types";
import { undoable } from "./undoable";

function liveLead(leadId: string): Lead | undefined {
  const verticalId = verticalOfLead(leadId);
  return verticalId ? usePulse.getState().workspaces[verticalId].leads[leadId] : undefined;
}

function moveDetail(lead: Lead, to: StageKey, lostReason: string | undefined): string {
  if (to === "lost" && lostReason) return `${lead.name}. ${lostReason}.`;
  if (to !== "won" || lead.value <= 0) return lead.name;
  const worth = `${lead.name}, ${money(lead.value)}.`;
  return lead.answeredBy === "ai" && lead.firstResponseMs !== null
    ? `${worth} First answered in ${latency(lead.firstResponseMs)}.`
    : worth;
}

/** A closing dialog hands focus back a moment later. The screen gets the last word after that. */
const DIALOG_SETTLES_MS = 50;

/**
 * Moving a lead, the same on every screen: it says what happened, offers Undo,
 * and asks what went wrong before a lead is marked lost.
 * `onSettled` runs when the lead has reached its place, or gone back to it, so the
 * screen can put focus there.
 */
export function useStageMoves(onSettled?: (leadId: string) => void) {
  const { stageLabels } = useVertical();
  /** Dropped on Lost and waiting for a reason. Nothing is saved until there is one. */
  const [losing, setLosing] = useState<{ leadId: string; index: number } | null>(null);

  const commit = useCallback(
    (leadId: string, to: StageKey, index: number, reason?: string) => {
      const lead = liveLead(leadId);
      if (!lead) return;
      const { moveLead, updateLead } = usePulse.getState();
      const stayed = lead.stage === to;
      const putBack = undoable(leadId, () => {
        moveLead(leadId, to, index);
        if (!stayed && reason !== lead.lostReason) updateLead(leadId, { lostReason: reason });
      });
      toast({
        title: `Moved ${stayed ? "within" : "to"} ${stageLabels[to]}`,
        description: stayed ? lead.name : moveDetail(lead, to, reason),
        action: {
          label: "Undo",
          onClick: () => {
            putBack();
            onSettled?.(leadId);
          },
        },
      });
      onSettled?.(leadId);
    },
    [stageLabels, onSettled],
  );

  /** Position 0 is the top of the column. */
  const move = useCallback(
    (leadId: string, to: StageKey, index = 0) => {
      if (to === "lost" && liveLead(leadId)?.stage !== "lost") setLosing({ leadId, index });
      else commit(leadId, to, index);
    },
    [commit],
  );

  const closeDialog = () => {
    if (!losing) return;
    setLosing(null);
    setTimeout(() => onSettled?.(losing.leadId), DIALOG_SETTLES_MS);
  };
  const confirmLost = (reason: string) => {
    if (losing) commit(losing.leadId, "lost", losing.index, reason);
    closeDialog();
  };

  return { losing, move, confirmLost, cancelLost: closeDialog };
}
