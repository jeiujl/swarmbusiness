"use client";

import { useCallback, useMemo } from "react";
import { VERTICALS } from "@/lib/data";
import { applyProspect, fill, tokensFor } from "@/lib/fill";
import { usePulse, verticalOfLead } from "@/lib/store/pulse";
import type {
  BusinessProfile,
  Lead,
  TimelineEvent,
  VerticalConfig,
  Workspace,
} from "@/lib/types";

const NO_EVENTS: TimelineEvent[] = [];

/** Static config of the industry picked in the top bar. */
export function useVertical(): VerticalConfig {
  return VERTICALS[usePulse((state) => state.verticalId)];
}

/** Live data of the industry picked in the top bar. */
export function useWorkspace(): Workspace {
  return usePulse((state) => state.workspaces[state.verticalId]);
}

/** Every contact in the current industry, newest first. Check `kind` before counting leads. */
export function useLeads(): Lead[] {
  const { leads } = useWorkspace();
  return useMemo(() => Object.values(leads).sort((a, b) => b.createdAt - a.createdAt), [leads]);
}

/** One lead from any industry. */
export function useLead(leadId: string | null | undefined): Lead | undefined {
  return usePulse((state) => {
    const verticalId = leadId ? verticalOfLead(leadId) : null;
    return verticalId && leadId ? state.workspaces[verticalId].leads[leadId] : undefined;
  });
}

/** A lead's history, oldest first. */
export function useLeadEvents(leadId: string | null | undefined): TimelineEvent[] {
  return usePulse((state) => {
    const verticalId = leadId ? verticalOfLead(leadId) : null;
    return (verticalId && leadId && state.workspaces[verticalId].events[leadId]) || NO_EVENTS;
  });
}

/** The business on screen: the prospect's name and city when they have been entered. */
export function useBusiness(): BusinessProfile {
  const vertical = useVertical();
  const prospect = usePulse((state) => state.prospect);
  return useMemo(() => applyProspect(vertical.business, prospect), [vertical, prospect]);
}

/** Replaces {tokens} in any copy that comes from the data files. */
export function useFill(): (template: string, lead?: Lead) => string {
  const vertical = useVertical();
  const prospect = usePulse((state) => state.prospect);
  return useCallback(
    (template, lead) => fill(template, tokensFor(vertical, prospect, lead)),
    [vertical, prospect],
  );
}
