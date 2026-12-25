"use client";

import { useMemo } from "react";
import { midSentence, nextVisits, useRememberList } from "@/components/lead";
import { Page, PageHeader } from "@/components/ui";
import { money } from "@/lib/format";
import { useMediaQuery, useNow } from "@/lib/hooks";
import { OPEN_STAGES, stageTotals } from "@/lib/metrics";
import { useUi, useVertical, useWorkspace } from "@/lib/store";
import { STAGE_KEYS, type Workspace } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Board } from "./board";
import { PhoneBoard } from "./phone-board";

/** A lead from the simulator stands out this long. After that it is a lead like any other. */
const FRESH_MS = 30 * 60_000;

export interface BoardProps {
  workspace: Workspace;
  totals: ReturnType<typeof stageTotals>;
  /** Start of each lead's next visit. */
  visits: ReadonlyMap<string, number>;
  /** The lead that should be found at a glance. */
  freshId: string | null;
}

function newestSimulated(leads: Workspace["leads"], since: number): string | null {
  let newest: { id: string; createdAt: number } | null = null;
  for (const lead of Object.values(leads)) {
    if (!lead.simulated || lead.kind !== "lead" || lead.createdAt < since) continue;
    if (!newest || lead.createdAt > newest.createdAt) newest = lead;
  }
  return newest?.id ?? null;
}

export function PipelineView() {
  const vertical = useVertical();
  const workspace = useWorkspace();
  const presenting = useUi((state) => state.presenting);
  const isWide = useMediaQuery("(min-width: 48rem)");
  const now = useNow();
  const { leads, board: order, appointments } = workspace;
  useRememberList(useMemo(() => STAGE_KEYS.flatMap((stage) => order[stage]), [order]));

  const totals = useMemo(() => stageTotals(workspace), [workspace]);
  const visits = useMemo(
    () => new Map([...nextVisits(appointments, now)].map(([id, visit]) => [id, visit.startAt])),
    [appointments, now],
  );
  const freshId = useMemo(
    () => newestSimulated(leads, presenting ? 0 : now - FRESH_MS),
    [leads, presenting, now],
  );

  const open = OPEN_STAGES.reduce(
    (sum, stage) => ({
      count: sum.count + totals[stage].count,
      value: sum.value + totals[stage].value,
    }),
    { count: 0, value: 0 },
  );
  const header = (
    <PageHeader
      title="Pipeline"
      description={`${open.count} open, ${money(open.value)} ${midSentence(vertical.lexicon.valueLabel)}`}
    />
  );
  const board = { workspace, totals, visits, freshId };

  if (!isWide) {
    return (
      <Page>
        <div className={presenting ? "sr-only" : undefined}>{header}</div>
        <PhoneBoard key={vertical.id} {...board} />
      </Page>
    );
  }
  return (
    <div
      className={cn(
        "flex min-h-96 flex-col gap-4 px-6 pt-6 pb-3",
        // Fills the window, so columns scroll by themselves and the page never does.
        presenting ? "h-[calc(100dvh-var(--dock-h))]" : "h-[calc(100dvh-3rem-var(--dock-h))]",
      )}
    >
      <div className={presenting ? "sr-only" : undefined}>{header}</div>
      <Board key={vertical.id} {...board} />
    </div>
  );
}
