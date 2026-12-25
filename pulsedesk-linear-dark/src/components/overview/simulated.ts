/** Tells what a simulated run changed, so nobody has to remember yesterday's number. */

import {
  type Kpi,
  type Lead,
  STAGE_KEYS,
  type StageKey,
  type VerticalConfig,
  type Workspace,
} from "@/lib/types";
import { getKpis } from "@/lib/metrics";

const isSimulated = (lead: Lead | undefined) => lead?.simulated === true;

/** The most recent one, whatever order the leads are kept in. */
export function newestSimulated(workspace: Workspace): Lead | undefined {
  return Object.values(workspace.leads)
    .filter(isSimulated)
    .toSorted((a, b) => b.createdAt - a.createdAt)[0];
}

function withoutSimulated(workspace: Workspace): Workspace {
  const { leads } = workspace;
  const isReal = ({ leadId }: { leadId: string | null }) => !leadId || !isSimulated(leads[leadId]);
  return {
    ...workspace,
    leads: Object.fromEntries(Object.entries(leads).filter(([, lead]) => !isSimulated(lead))),
    board: Object.fromEntries(
      STAGE_KEYS.map((stage) => [
        stage,
        workspace.board[stage].filter((id) => !isSimulated(leads[id])),
      ]),
    ) as Record<StageKey, string[]>,
    appointments: workspace.appointments.filter(isReal),
    quotes: workspace.quotes.filter(isReal),
  };
}

/** How much of each headline number came from the simulator. Empty when nothing was simulated. */
export function simulatedPart(
  vertical: VerticalConfig,
  workspace: Workspace,
  now: number,
): Partial<Record<Kpi["key"], number>> {
  if (!newestSimulated(workspace)) return {};
  const before = new Map(
    getKpis(vertical, withoutSimulated(workspace), now).map(({ key, value }) => [key, value]),
  );
  return Object.fromEntries(
    getKpis(vertical, workspace, now).map(({ key, value }) => [
      key,
      value - (before.get(key) ?? value),
    ]),
  );
}
