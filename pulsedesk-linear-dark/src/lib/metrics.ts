import { startOfDay } from "@/lib/format";
import {
  STAGE_KEYS,
  type DayStat,
  type Kpi,
  type Lead,
  type ResponseSample,
  type StageKey,
  type VerticalConfig,
  type Workspace,
} from "@/lib/types";
import { seededRandom } from "@/lib/utils";

/* STUB internals: agent 2 owns this file. The signatures are the contract. */

const DAY = 86_400_000;

/** 60 days ending yesterday, oldest first. Identical on every load of the same day. */
export function getHistory(vertical: VerticalConfig, now: number): DayStat[] {
  const random = seededRandom(vertical.id.length * 7919);
  const today = startOfDay(now);
  return Array.from({ length: 60 }, (_, i) => {
    const leads = Math.round((vertical.benchmarks.monthlyLeads / 30) * (0.7 + random() * 0.7));
    const missed = Math.round((leads * vertical.benchmarks.missedPct) / 100);
    const booked = Math.round(missed * (0.35 + random() * 0.25));
    return {
      date: today - (60 - i) * DAY,
      leads,
      missed,
      booked,
      recovered: Math.round(booked * 0.35 * vertical.benchmarks.avgTicket),
    };
  });
}

export function stageTotals(workspace: Workspace): Record<StageKey, { count: number; value: number }> {
  return Object.fromEntries(
    STAGE_KEYS.map((stage) => {
      const ids = workspace.board[stage];
      return [
        stage,
        { count: ids.length, value: ids.reduce((sum, id) => sum + (workspace.leads[id]?.value ?? 0), 0) },
      ];
    }),
  ) as Record<StageKey, { count: number; value: number }>;
}

/** Stages that still represent money in play. */
export const OPEN_STAGES: StageKey[] = ["new", "qualified", "booked", "quoted"];

/**
 * The headline numbers. They must move when a simulated lead is booked or a card
 * changes column, and must agree with the board and the contact list.
 */
export function getKpis(vertical: VerticalConfig, workspace: Workspace, now: number): Kpi[] {
  const history = getHistory(vertical, now).slice(-30);
  const totals = stageTotals(workspace);
  const leads = Object.values(workspace.leads).filter((lead) => lead.kind === "lead");
  const responses = leads.map((l) => l.firstResponseMs).filter((ms): ms is number => ms !== null).sort((a, b) => a - b);
  const spark = history.slice(-12);
  const sum = (key: "recovered" | "booked") => history.reduce((total, day) => total + day[key], 0);
  return [
    { key: "recovered", label: "Recovered revenue", value: sum("recovered") + totals.won.value, format: "money", deltaPct: 18, goodWhen: "up", spark: spark.map((d) => d.recovered), hint: "Won from leads nobody picked up first time, last 30 days." },
    { key: "response", label: "Median first response", value: responses[Math.floor(responses.length / 2)] ?? 0, format: "ms", deltaPct: -96, goodWhen: "down", spark: spark.map((d) => 3200 + d.leads * 40), hint: "Time from the lead arriving to the first reply." },
    { key: "booked", label: "Booked from missed calls", value: sum("booked") + totals.booked.count, format: "count", deltaPct: 24, goodWhen: "up", spark: spark.map((d) => d.booked), hint: "Appointments that began as a call nobody answered." },
    { key: "pipeline", label: "Open pipeline", value: OPEN_STAGES.reduce((total, stage) => total + totals[stage].value, 0), format: "money", deltaPct: 9, goodWhen: "up", spark: spark.map((d) => d.leads), hint: "Everything on the board that is not won or lost." },
  ];
}

/** Points for the first-response strip: recent leads against how it was before. */
export function getResponseSamples(vertical: VerticalConfig, workspace: Workspace): ResponseSample[] {
  const now = Object.values(workspace.leads)
    .filter((lead): lead is Lead & { firstResponseMs: number } => lead.firstResponseMs !== null)
    .map((lead) => ({ id: lead.id, leadId: lead.id, label: lead.name, ms: lead.firstResponseMs, group: "now" as const }));
  const before = vertical.benchmarks.beforeResponseMin.map((minutes, i) => ({
    id: `before-${i}`,
    leadId: null,
    label: "Before PulseDesk",
    ms: minutes * 60_000,
    group: "before" as const,
  }));
  return [...now, ...before];
}

/** Leads waiting on a person, most urgent first. */
export function needsPerson(workspace: Workspace): Lead[] {
  return Object.values(workspace.leads)
    .filter((lead) => lead.needsHuman)
    .sort((a, b) => b.value - a.value);
}
