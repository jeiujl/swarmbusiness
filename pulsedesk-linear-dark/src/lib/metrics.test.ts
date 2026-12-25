import { describe, expect, it } from "vitest";
import { INDUSTRIES, VERTICAL_LIST, buildWorkspace } from "@/lib/data";
import { isWorkday } from "@/lib/data/calendar";
import { computeRoi } from "@/lib/roi";
import type {
  Kpi,
  KpiKey,
  Lead,
  NewTimelineEvent,
  StageKey,
  VerticalConfig,
  Workspace,
} from "@/lib/types";
import {
  OPEN_STAGES,
  getHistory,
  getKpis,
  getResponseSamples,
  needsPerson,
  stageTotals,
} from "./metrics";

const at = (...date: [number, number, number, number, number]) => new Date(...date).getTime();

/** Awkward days to open a demo on. */
const MOMENTS: Record<string, number> = {
  "Monday 8 AM": at(2026, 0, 12, 8, 0),
  "Friday 5 PM": at(2026, 5, 26, 17, 0),
  "a Saturday": at(2026, 7, 15, 13, 20),
  "New Year's Day": at(2027, 0, 1, 11, 0),
  "Christmas morning": at(2026, 11, 25, 9, 0),
  "the day clocks go forward": at(2026, 2, 8, 10, 30),
  "a month after clocks went back": at(2026, 10, 30, 9, 15),
  "just after midnight": at(2026, 3, 14, 0, 4),
  "leap day": at(2028, 1, 29, 15, 45),
};

const CASES = VERTICAL_LIST.flatMap((vertical) =>
  Object.entries(MOMENTS).map(([moment, now]) => ({
    name: `${vertical.id}, ${moment}`,
    vertical,
    now,
  })),
);

const total = (values: number[]) => values.reduce((sum, value) => sum + value, 0);
const arrivalOf = (workspace: Workspace, lead: Lead) =>
  workspace.events[lead.id].find((event) => event.kind !== "ai_step")!;
const wasPickedUp = (workspace: Workspace, lead: Lead) => {
  const arrival = arrivalOf(workspace, lead);
  return arrival.kind === "call" && arrival.outcome === "answered";
};

describe.each(CASES)("the 60 days for $name", ({ vertical, now }) => {
  const history = getHistory(vertical, now);
  const before = history.slice(0, 30);
  const since = history.slice(30);

  it("ends yesterday and has every day once", () => {
    expect(history).toHaveLength(60);
    history.forEach(({ date }, i) => {
      const day = new Date(now);
      expect(date).toBe(new Date(day.getFullYear(), day.getMonth(), day.getDate() - 60 + i).getTime());
    });
  });

  it("is made of whole numbers that fit inside each other", () => {
    for (const day of history) {
      expect(Object.values(day).every(Number.isInteger)).toBe(true);
      expect(day.missed).toBeLessThanOrEqual(day.leads);
      expect(day.booked).toBeLessThanOrEqual(day.missed);
      expect(day.recovered).toBeGreaterThanOrEqual(0);
    }
  });

  it("adds up to this trade's own month", () => {
    const { monthlyLeads, missedPct } = vertical.benchmarks;
    expect(total(since.map(({ leads }) => leads))).toBe(monthlyLeads);
    expect(total(since.map(({ missed }) => missed))).toBe(Math.round((monthlyLeads * missedPct) / 100));
  });

  it("is quieter when the business is closed, and wins nothing then", () => {
    const { schedule } = INDUSTRIES[vertical.id];
    const [open, closed] = [true, false].map((isOpen) =>
      history.filter(({ date }) => isWorkday(schedule, new Date(date)) === isOpen),
    );
    const perDay = (days: typeof history) => total(days.map(({ leads }) => leads)) / days.length;
    expect(perDay(open)).toBeGreaterThan(perDay(closed) * 1.5);
    expect(total(closed.map(({ recovered }) => recovered))).toBe(0);
  });

  it("is better after the switch, by what the ROI calculator opens with", () => {
    const gained =
      total(since.map(({ recovered }) => recovered)) - total(before.map(({ recovered }) => recovered));
    expect(gained).toBe(Math.round(computeRoi(vertical.roiDefaults).revenue));
    expect(total(since.map(({ booked }) => booked))).toBeGreaterThan(
      total(before.map(({ booked }) => booked)),
    );
  });

  it("has room for everything already on the board", () => {
    const workspace = buildWorkspace(vertical.id, now);
    const leads = Object.values(workspace.leads).filter(
      (lead) => lead.kind === "lead" && !wasPickedUp(workspace, lead),
    );
    const won = leads.filter(({ stage }) => stage === "won").map(({ value }) => value);
    expect(total(won)).toBeLessThanOrEqual(total(since.map(({ recovered }) => recovered)));

    const booked = leads.filter(
      (lead) =>
        arrivalOf(workspace, lead).kind === "call" &&
        workspace.events[lead.id].some((event) => event.kind === "stage" && event.to === "booked"),
    );
    expect(booked.length).toBeLessThanOrEqual(total(since.map((day) => day.booked)));
  });
});

it("gives the same history all day long", () => {
  const [roofing] = VERTICAL_LIST;
  const morning = getHistory(roofing, at(2026, 4, 5, 7, 0));
  getHistory(roofing, at(2026, 4, 6, 7, 0));
  expect(getHistory(roofing, at(2026, 4, 5, 23, 59))).toEqual(morning);
});

/* ------------------------------------------------------------------ */
/* KPIs                                                                */
/* ------------------------------------------------------------------ */

const NOW = at(2026, 0, 14, 12, 0);

function read(vertical: VerticalConfig, workspace: Workspace, now = NOW): Record<KpiKey, Kpi> {
  return Object.fromEntries(
    getKpis(vertical, workspace, now).map((kpi) => [kpi.key, kpi]),
  ) as Record<KpiKey, Kpi>;
}

/** What the store does when somebody drags a card. */
function move(workspace: Workspace, lead: Lead, to: StageKey): Workspace {
  const board = Object.fromEntries(
    Object.entries(workspace.board).map(([stage, ids]) => [stage, ids.filter((id) => id !== lead.id)]),
  ) as Workspace["board"];
  board[to].unshift(lead.id);
  return {
    ...workspace,
    board,
    leads: { ...workspace.leads, [lead.id]: { ...lead, stage: to } },
    events: {
      ...workspace.events,
      [lead.id]: [
        ...workspace.events[lead.id],
        { id: `evt_${to}`, kind: "stage", at: NOW, from: lead.stage, to, by: "human" },
      ],
    },
  };
}

/** A lead that was not in the sample data. */
function arrive(
  workspace: Workspace,
  arrival: NewTimelineEvent,
  { stage, value }: { stage: StageKey; value: number },
): { workspace: Workspace; lead: Lead } {
  const model = Object.values(workspace.leads).find(({ kind }) => kind === "lead")!;
  const lead: Lead = {
    ...model,
    id: `${model.verticalId}_sim-1`,
    source: arrival.kind === "call" ? "missed_call" : "web_form",
    stage,
    value,
    simulated: true,
    createdAt: NOW,
    firstResponseMs: 2400,
  };
  return {
    lead,
    workspace: {
      ...workspace,
      leads: { ...workspace.leads, [lead.id]: lead },
      board: { ...workspace.board, [stage]: [lead.id, ...workspace.board[stage]] },
      events: { ...workspace.events, [lead.id]: [{ ...arrival, id: "evt_arrival" }] },
    },
  };
}

const MISSED: NewTimelineEvent = { kind: "call", at: NOW, direction: "in", outcome: "missed" };
const PICKED_UP: NewTimelineEvent = { ...MISSED, outcome: "answered" };
const FORM: NewTimelineEvent = { kind: "form", at: NOW, formName: "Website form", fields: [] };

describe.each(VERTICAL_LIST)("the headline numbers for $id", (vertical) => {
  const sample = buildWorkspace(vertical.id, NOW);
  const start = read(vertical, sample);
  const { recovered, response, booked, pipeline } = start;
  const leads = Object.values(sample.leads).filter(({ kind }) => kind === "lead");
  const missed = leads.filter((lead) => !wasPickedUp(sample, lead));

  it("come in a fixed order, each with twelve points that end on what is true now", () => {
    expect(getKpis(vertical, sample, NOW).map(({ key }) => key)).toEqual([
      "recovered",
      "response",
      "booked",
      "pipeline",
    ]);
    for (const { spark, value, deltaPct, hint } of Object.values(start)) {
      expect(spark).toHaveLength(12);
      expect(spark.every(Number.isFinite)).toBe(true);
      expect(Number.isFinite(value) && Number.isFinite(deltaPct)).toBe(true);
      expect(hint).toMatch(/\.$/);
    }
    expect(response.spark.at(-1)).toBe(response.value);
    expect(pipeline.spark.at(-1)).toBe(pipeline.value);
  });

  it("agree with the calculator, the board and the contact list", () => {
    expect(recovered.value).toBe(Math.round(computeRoi(vertical.roiDefaults).revenue));
    const totals = stageTotals(sample);
    expect(pipeline.value).toBe(total(OPEN_STAGES.map((stage) => totals[stage].value)));
    const now = getResponseSamples(vertical, sample).filter(({ group }) => group === "now");
    expect(now).toHaveLength(leads.filter(({ firstResponseMs }) => firstResponseMs !== null).length);
    expect(now.filter(({ ms }) => ms < response.value).length).toBeLessThanOrEqual(now.length / 2);
    expect(now.filter(({ ms }) => ms > response.value).length).toBeLessThanOrEqual(now.length / 2);
  });

  it("are better than the 30 days before, by an amount an owner would believe", () => {
    expect(response.value).toBeLessThan(6000);
    expect(response.deltaPct).toBeLessThan(-90);
    expect(response.deltaPct).toBeGreaterThan(-100);
    for (const kpi of [recovered, booked, pipeline]) {
      expect(kpi.deltaPct).toBeGreaterThan(0);
      expect(kpi.deltaPct).toBeLessThan(150);
    }
  });

  it("count a simulated missed call that books, and then when it is won", () => {
    const run = arrive(sample, MISSED, { stage: "booked", value: 1234 });
    const after = read(vertical, run.workspace);
    expect(after.booked.value).toBe(booked.value + 1);
    expect(after.booked.deltaPct).toBeGreaterThan(booked.deltaPct);
    expect(after.pipeline.value).toBe(pipeline.value + 1234);
    expect(after.recovered.value).toBe(recovered.value);

    const won = read(vertical, move(run.workspace, run.lead, "won"));
    expect(won.booked.value).toBe(booked.value + 1);
    expect(won.pipeline.value).toBe(pipeline.value);
    expect(won.recovered.value).toBe(recovered.value + 1234);
  });

  it("do not call a web form a missed call", () => {
    const run = arrive(sample, FORM, { stage: "booked", value: 1234 });
    const after = read(vertical, run.workspace);
    expect(after.booked.value).toBe(booked.value);
    expect(after.pipeline.value).toBe(pipeline.value + 1234);
    expect(read(vertical, move(run.workspace, run.lead, "won")).recovered.value).toBe(
      recovered.value + 1234,
    );
  });

  it("take no credit for a call a person picked up", () => {
    const run = arrive(sample, PICKED_UP, { stage: "won", value: 1234 });
    const after = read(vertical, run.workspace);
    expect(after.recovered.value).toBe(recovered.value);
    expect(after.booked.value).toBe(booked.value);
  });

  it("follow a sample lead to Won and back without counting it twice", () => {
    const quoted = missed.find(({ stage }) => stage === "quoted")!;
    const won = move(sample, quoted, "won");
    expect(read(vertical, won).recovered.value).toBe(recovered.value + quoted.value);
    expect(read(vertical, won).pipeline.value).toBe(pipeline.value - quoted.value);
    const back = move(won, won.leads[quoted.id], "quoted");
    for (const kpi of Object.values(read(vertical, back))) {
      expect(kpi.value).toBe(start[kpi.key].value);
    }
  });

  it("give up a sample win that is taken back, or turns out not to be a lead", () => {
    const won = missed.find(({ stage }) => stage === "won")!;
    const expected = recovered.value - won.value;
    expect(read(vertical, move(sample, won, "quoted")).recovered.value).toBe(expected);
    const notALead = {
      ...sample,
      leads: { ...sample.leads, [won.id]: { ...won, kind: "other" as const } },
    };
    expect(read(vertical, notALead).recovered.value).toBe(expected);
  });

  it("keep a booking that was made and then lost", () => {
    const visit = missed.find(
      (lead) => lead.stage === "booked" && arrivalOf(sample, lead).kind === "call",
    );
    if (!visit) return;
    expect(read(vertical, move(sample, visit, "lost")).booked.value).toBe(booked.value);
    expect(read(vertical, move(sample, visit, "new")).booked.value).toBe(booked.value - 1);
  });
});

it("reads as zero, not as an error, when there is nobody at all", () => {
  const [roofing] = VERTICAL_LIST;
  const empty: Workspace = {
    ...buildWorkspace("roofing", NOW),
    leads: {},
    board: { new: [], qualified: [], booked: [], quoted: [], won: [], lost: [] },
    events: {},
    appointments: [],
    quotes: [],
  };
  const { response, pipeline } = read(roofing, empty);
  expect([response.value, pipeline.value, pipeline.deltaPct]).toEqual([0, 0, 0]);
  expect(needsPerson(empty)).toEqual([]);
});

describe("needsPerson", () => {
  it.each(VERTICAL_LIST)("puts the most urgent first in $id, customers included", ({ id }) => {
    const waiting = needsPerson(buildWorkspace(id, NOW));
    const urgency = waiting.map((lead) => ["now", "this_week", "flexible"].indexOf(lead.urgency));
    expect(urgency).toEqual(urgency.toSorted());
    expect(waiting.some(({ kind }) => kind === "customer")).toBe(true);
    expect(waiting.every(({ needsHuman }) => needsHuman)).toBe(true);
  });
});
