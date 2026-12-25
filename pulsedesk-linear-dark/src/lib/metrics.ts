/**
 * Every headline number, worked out in one place.
 *
 * The story behind them: this business switched PulseDesk on 30 days ago. `getHistory`
 * makes up the 60 days around that moment so that they add up to the trade's own
 * economics, and the KPIs compare the last 30 days with the 30 before.
 *
 *   Recovered revenue         Work won from leads nobody picked up live: the last 30 days
 *                             less the 30 before. Until somebody changes the board it is
 *                             the revenue in the ROI calculator's opening answer.
 *   Median first response     The middle wait among the leads in the contact list. The
 *                             change is against `benchmarks.beforeResponseMin`.
 *   Booked from missed calls  Visits that began as a call nobody answered, last 30 days.
 *   Open pipeline             Everything on the board that is neither won nor lost. The
 *                             change is against the same board with only the callbacks
 *                             the office used to manage by itself.
 *
 * The sample leads belong to the sample month, so they are never added on top of it.
 * What happens in the demo is: a simulated or added lead counts in full, and a sample
 * lead counts for how far it has moved from where the sample left it.
 */

import { INDUSTRIES } from "@/lib/data";
import { daysBefore, isWorkday } from "@/lib/data/calendar";
import { hash, isSampleEvent } from "@/lib/data/play";
import { startOfDay } from "@/lib/format";
import { computeRoi } from "@/lib/roi";
import {
  STAGE_KEYS,
  type DayStat,
  type Kpi,
  type Lead,
  type ResponseSample,
  type StageKey,
  type TimelineEvent,
  type Urgency,
  type VerticalConfig,
  type VerticalId,
  type Workspace,
} from "@/lib/types";
import { seededRandom } from "@/lib/utils";

const MINUTE = 60_000;
/** Days on each side of the switch. */
const PERIOD = 30;
/** Days in one point of a sparkline: 12 points for 60 days. */
const BUCKET = 5;

/** Stages that still represent money in play. */
export const OPEN_STAGES: StageKey[] = ["new", "qualified", "booked", "quoted"];

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

function median(values: number[]): number {
  const sorted = values.toSorted((a, b) => a - b);
  const middle = sorted.length >> 1;
  if (sorted.length === 0) return 0;
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function buckets(values: number[]): number[][] {
  return Array.from({ length: values.length / BUCKET }, (_, i) =>
    values.slice(i * BUCKET, (i + 1) * BUCKET),
  );
}

/* ------------------------------------------------------------------ */
/* The 60 days                                                         */
/* ------------------------------------------------------------------ */

/** Share of missed leads the office used to get hold of by itself, hours later. Our assumption. */
const OWN_CALLBACKS = 0.5;
/** Some people never answer anybody. */
const MOST_REACHABLE = 0.85;

/** Share of missed leads that ended up in a conversation, before the switch and since. */
function reach({ roiDefaults }: VerticalConfig): { before: number; since: number } {
  const recovery = roiDefaults.recoveryPct / 100;
  const before = Math.min(OWN_CALLBACKS, MOST_REACHABLE - recovery);
  return { before, since: before + recovery };
}

/** Hands out `total` whole units by weight, never more than `most` to one of them. */
function spread(total: number, weights: number[], most?: number[]): number[] {
  const given = weights.map(() => 0);
  for (let left = total; left > 0; left--) {
    let next = -1;
    let claim = 0;
    weights.forEach((weight, i) => {
      const stake = given[i] < (most?.[i] ?? Infinity) ? weight / (2 * given[i] + 1) : 0;
      if (stake > claim) [next, claim] = [i, stake];
    });
    if (next === -1) break;
    given[next]++;
  }
  return given;
}

const made = new Map<VerticalId, { today: number; days: DayStat[] }>();

/** 60 days ending yesterday, oldest first. Identical on every load of the same day. */
export function getHistory(vertical: VerticalConfig, now: number): DayStat[] {
  const today = startOfDay(now);
  const last = made.get(vertical.id);
  if (last?.today === today) return last.days;
  const days = makeHistory(vertical, today);
  made.set(vertical.id, { today, days });
  return days;
}

function makeHistory(vertical: VerticalConfig, today: number): DayStat[] {
  const { schedule } = INDUSTRIES[vertical.id];
  const { benchmarks, roiDefaults } = vertical;
  const random = seededRandom(hash(vertical.id));
  const wobble = () => 0.7 + 0.6 * random();
  const isClosed = (day: Date) => !isWorkday(schedule, day);

  const closeRate = roiDefaults.closePct / 100;
  /* A conversation becomes work in two steps: it gets booked, and the booking closes. */
  const bookRate = roiDefaults.closePct / benchmarks.closePct;
  const reached = reach(vertical);
  const extra = Math.round(computeRoi(roiDefaults).revenue);
  const ownRevenue = Math.round((extra * reached.before) / (reached.since - reached.before));

  const days = Array.from({ length: 2 * PERIOD }, (_, i) => daysBefore(today, 2 * PERIOD - i));

  function period(dates: Date[], size: number, share: number, revenue: number): DayStat[] {
    const total = Math.round(benchmarks.monthlyLeads * size);
    const totalMissed = Math.round((total * benchmarks.missedPct) / 100);
    const leads = spread(
      total,
      dates.map((day) => (isClosed(day) ? 0.35 : day.getDay() === 1 ? 1.25 : 1) * wobble()),
    );
    const missed = spread(
      totalMissed,
      dates.map((day, i) => leads[i] * (isClosed(day) ? 2.5 : 1) * wobble()),
      leads,
    );
    /* Rounded against us, before and since. */
    const bookings = totalMissed * share * bookRate;
    const booked = spread(
      share === reached.before ? Math.ceil(bookings) : Math.floor(bookings),
      missed.map((count) => count * wobble()),
      missed,
    );
    const wins = Math.max(1, Math.round(totalMissed * share * closeRate));
    const recovered = split(
      revenue,
      spread(
        wins,
        dates.map((day) => (isClosed(day) ? 0 : wobble())),
      ),
    );
    return dates.map((day, i) => ({
      date: day.getTime(),
      leads: leads[i],
      missed: missed[i],
      booked: booked[i],
      recovered: recovered[i],
    }));
  }

  /** Cuts `revenue` into jobs of different sizes, on the days they were won. */
  function split(revenue: number, wins: number[]): number[] {
    const sizes = wins.map((count) => sum(Array.from({ length: count }, wobble)));
    let left = revenue;
    let weight = sum(sizes);
    return sizes.map((size) => {
      if (size === 0) return 0;
      const amount = Math.round((left * size) / weight);
      left -= amount;
      weight -= size;
      return amount;
    });
  }

  return [
    ...period(days.slice(0, PERIOD), 0.97, reached.before, ownRevenue),
    ...period(days.slice(PERIOD), 1, reached.since, ownRevenue + extra),
  ];
}

/* ------------------------------------------------------------------ */
/* What the board adds                                                 */
/* ------------------------------------------------------------------ */

export function stageTotals(
  workspace: Workspace,
): Record<StageKey, { count: number; value: number }> {
  return Object.fromEntries(
    STAGE_KEYS.map((stage) => {
      const ids = workspace.board[stage];
      return [
        stage,
        { count: ids.length, value: sum(ids.map((id) => workspace.leads[id]?.value ?? 0)) },
      ];
    }),
  ) as Record<StageKey, { count: number; value: number }>;
}

interface Standing {
  stage: StageKey;
  /** Got as far as a booked visit, even if it was lost afterwards. */
  isBooked: boolean;
}

function standing(stage: StageKey, events: TimelineEvent[]): Standing {
  const isPastBooking = (key: StageKey | null) =>
    key === "booked" || key === "quoted" || key === "won";
  return {
    stage,
    isBooked:
      isPastBooking(stage) ||
      (stage === "lost" && events.some((event) => event.kind === "stage" && isPastBooking(event.from))),
  };
}

/** Where the sample data left this lead. Null for one that was added since. */
function sampleStanding(leadId: string, events: TimelineEvent[]): Standing | null {
  const own = events.filter((event) => isSampleEvent(leadId, event));
  const last = own.findLast((event) => event.kind === "stage");
  return last ? standing(last.to, own) : null;
}

/** What people have changed since the sample was made. */
function changes(workspace: Workspace) {
  let recovered = 0;
  let booked = 0;
  let sampleOpen = 0;
  for (const lead of Object.values(workspace.leads)) {
    const events = workspace.events[lead.id] ?? [];
    const before = sampleStanding(lead.id, events);
    const after = lead.kind === "lead" ? standing(lead.stage, events) : null;
    if (before && OPEN_STAGES.includes(before.stage)) sampleOpen += lead.value;

    const arrival = events.find((event) => event.kind !== "ai_step");
    const isCall = arrival?.kind === "call";
    if (isCall && arrival.outcome === "answered") continue;
    recovered += (Number(after?.stage === "won") - Number(before?.stage === "won")) * lead.value;
    if (isCall || lead.source === "missed_call") {
      booked += Number(after?.isBooked ?? false) - Number(before?.isBooked ?? false);
    }
  }
  return { recovered, booked, sampleOpen };
}

/* ------------------------------------------------------------------ */
/* KPIs                                                                */
/* ------------------------------------------------------------------ */

/** In these trades the money comes long after the win, so the number may not pass for income. */
const RECOVERED_WORDS: Partial<Record<VerticalId, Pick<Kpi, "label" | "hint">>> = {
  "injury-law": {
    label: "Recovered fees, estimated",
    hint: "On cases signed from missed leads, over and above the 30 days before. Paid when a case settles.",
  },
  cleaning: {
    label: "Recovered contract value",
    hint: "First year of contracts signed from missed leads, over and above the 30 days before.",
  },
};

const percentChange = (value: number, before: number) =>
  before === 0 ? 0 : ((value - before) / before) * 100;

/** The headline numbers, as defined at the top of this file. */
export function getKpis(vertical: VerticalConfig, workspace: Workspace, now: number): Kpi[] {
  const history = getHistory(vertical, now);
  const { lexicon, stageLabels } = vertical;
  const live = changes(workspace);

  /** Two halves of 30 days, with whatever happened in the demo added to the last point. */
  const compare = (key: "recovered" | "booked", added: number) => {
    const daily = history.map((day) => day[key]);
    const spark = buckets(daily).map(sum);
    spark[spark.length - 1] += added;
    return { before: sum(daily.slice(0, PERIOD)), since: sum(daily.slice(PERIOD)) + added, spark };
  };
  const recovered = compare("recovered", live.recovered);
  const booked = compare("booked", live.booked);
  const response = responseTrend(vertical, workspace);
  const pipeline = pipelineTrend(vertical, workspace, live.sampleOpen);

  return [
    {
      key: "recovered",
      label: "Recovered revenue",
      hint: `${capital(lexicon.winPlural)} won from missed leads, over and above the 30 days before.`,
      ...RECOVERED_WORDS[vertical.id],
      value: recovered.since - recovered.before,
      format: "money",
      deltaPct: percentChange(recovered.since, recovered.before),
      goodWhen: "up",
      spark: recovered.spark,
    },
    {
      key: "response",
      label: "Median first response",
      hint: "From the moment a lead arrives to the first reply. Half of them wait less.",
      value: response.value,
      format: "ms",
      /* Never quite 100 percent, however it is rounded later. */
      deltaPct: Math.ceil(percentChange(response.value, response.before)),
      goodWhen: "down",
      spark: response.spark,
    },
    {
      key: "booked",
      label: "Booked from missed calls",
      hint: `${capital(lexicon.bookingPlural)} that began as a call nobody answered.`,
      value: booked.since,
      format: "count",
      deltaPct: percentChange(booked.since, booked.before),
      goodWhen: "up",
      spark: booked.spark,
    },
    {
      key: "pipeline",
      label: "Open pipeline",
      hint: `Everything on the board that is not in ${stageLabels.won} or ${stageLabels.lost}.`,
      value: pipeline.value,
      format: "money",
      deltaPct: percentChange(pipeline.value, pipeline.before),
      goodWhen: "up",
      spark: pipeline.spark,
    },
  ];
}

const capital = (words: string) => words.charAt(0).toUpperCase() + words.slice(1);

/** Hours, and then seconds. */
function responseTrend(vertical: VerticalConfig, workspace: Workspace) {
  const random = seededRandom(hash(`${vertical.id} response`));
  const waits = vertical.benchmarks.beforeResponseMin;
  const value = median(waitsOf(workspace).map(({ firstResponseMs }) => firstResponseMs));
  const half = PERIOD / BUCKET;
  const typical = () =>
    median(Array.from({ length: 9 }, () => waits[Math.floor(random() * waits.length)])) * MINUTE;
  return {
    value,
    before: median(waits) * MINUTE,
    spark: [
      ...Array.from({ length: half }, typical),
      ...Array.from({ length: half - 1 }, () => value * (0.85 + 0.3 * random())),
      value,
    ],
  };
}

/** Climbs from what the office's own callbacks kept open to what is open now. */
function pipelineTrend(vertical: VerticalConfig, workspace: Workspace, sampleOpen: number) {
  const random = seededRandom(hash(`${vertical.id} pipeline`));
  const totals = stageTotals(workspace);
  const value = sum(OPEN_STAGES.map((stage) => totals[stage].value));
  const missed = vertical.benchmarks.missedPct / 100;
  const reached = reach(vertical);
  const talkedTo = (share: number) => 1 - missed + missed * share;
  const before = Math.round((sampleOpen * talkedTo(reached.before)) / talkedTo(reached.since));
  const points = (2 * PERIOD) / BUCKET;
  return {
    value,
    before,
    spark: Array.from({ length: points }, (_, i) => {
      const progress = Math.max(0, (i + 1) / points - 0.5) * 2;
      if (progress === 1) return value;
      return Math.round((before + (value - before) * progress) * (0.96 + 0.08 * random()));
    }),
  };
}

/* ------------------------------------------------------------------ */
/* Waiting                                                             */
/* ------------------------------------------------------------------ */

type AnsweredLead = Lead & { firstResponseMs: number };

function waitsOf(workspace: Workspace): AnsweredLead[] {
  return Object.values(workspace.leads).filter(
    (lead): lead is AnsweredLead => lead.kind === "lead" && lead.firstResponseMs !== null,
  );
}

/** Points for the first-response strip: recent leads against how it was before. */
export function getResponseSamples(
  vertical: VerticalConfig,
  workspace: Workspace,
): ResponseSample[] {
  return [
    ...waitsOf(workspace).map((lead) => ({
      id: lead.id,
      leadId: lead.id,
      label: lead.name,
      ms: lead.firstResponseMs,
      group: "now" as const,
    })),
    ...vertical.benchmarks.beforeResponseMin.map((minutes, i) => ({
      id: `before-${i}`,
      leadId: null,
      label: "Before PulseDesk",
      ms: minutes * MINUTE,
      group: "before" as const,
    })),
  ];
}

const URGENCY_ORDER: Record<Urgency, number> = { now: 0, this_week: 1, flexible: 2 };

/**
 * Everybody who needs a person, leads or not: urgent ones first, then people nobody has
 * answered at all, then whoever has waited longest.
 */
export function needsPerson(workspace: Workspace): Lead[] {
  return Object.values(workspace.leads)
    .filter((lead) => lead.needsHuman)
    .sort(
      (a, b) =>
        URGENCY_ORDER[a.urgency] - URGENCY_ORDER[b.urgency] ||
        Number(a.firstResponseMs !== null) - Number(b.firstResponseMs !== null) ||
        a.lastActivityAt - b.lastActivityAt,
    );
}
