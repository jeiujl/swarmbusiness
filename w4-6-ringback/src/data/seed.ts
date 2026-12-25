import { isFree, offerSlots, type SlotOffer } from "@/lib/engine";
import { jobValue } from "@/lib/resolve";
import { addDays, addSeconds, at } from "@/lib/time";
import type { CallEvent, ClockTime, DayKey, Job, LocalIso, Shop, ShopSettings } from "@/lib/types";
import { historyOf } from "./history";
import { daysOfMonth, MONTH_DAYS, resolveDay, type PlannedDay } from "./history/calendar";
import {
  storyOn,
  type AnsweredPlan,
  type MonthPlan,
  type QuietPlan,
  type RecoveredPlan,
  type SpamPlan,
} from "./history/plan";
import { defaultSettings } from "./settings";

/** The two arrival times a caller was given, whichever they took. */
export type Offers = readonly [SlotOffer, SlotOffer];

export interface Seed {
  /** Newest first. */
  calls: CallEvent[];
  /** Newest first. */
  jobs: Job[];
  /** By job number. The conversation behind a job has to name the same times and the same tech. */
  offers: ReadonlyMap<string, Offers>;
}

/** A call before it has a number. Numbers are handed out last, once everything is in order. */
interface Draft {
  call: Omit<CallEvent, "id">;
  job: Omit<Job, "id" | "callId"> | null;
  offers: Offers | null;
  /** When the call used up a job number. Null when it did not. */
  numberedAt: LocalIso | null;
}

/** Turns the day and time of a planned call into a date. */
type Calendar = (plan: PlannedDay & { at: ClockTime }) => LocalIso;

/** A day never changes what happened, so each shop's history is worked out once. */
const known = new WeakMap<Shop, { demoDay: DayKey; seed: Seed }>();

/** `buildSeed`, remembered. The same shop and day give the same object back. */
export function seedFor(shop: Shop, demoDay: DayKey): Seed {
  const latest = known.get(shop);
  if (latest?.demoDay === demoDay) return latest.seed;
  const seed = buildSeed(shop, demoDay);
  known.set(shop, { demoDay, seed });
  return seed;
}

/**
 * Demo history for a shop, month by month up to `demoDay`. The same shop and day always give the same
 * rows, and every day gives the same totals: a call never leaves the month it was planned for.
 */
export function buildSeed(shop: Shop, demoDay: DayKey): Seed {
  const history = historyOf(shop);
  if (!history) return { calls: [], jobs: [], offers: new Map() };

  // History happened under factory settings, whatever the owner has changed since.
  const settings = defaultSettings(shop);
  const drafts = history.months
    .flatMap((month, back) => {
      const days = daysOfMonth(addDays(demoDay, -back * MONTH_DAYS), settings);
      return draftsOf(month, shop, settings, (plan) => at(resolveDay(plan, days), plan.at));
    })
    .sort((a, b) => b.call.at.localeCompare(a.call.at));
  settleVisits(drafts, shop, settings);

  const jobIds = new Map(
    drafts
      .flatMap((draft) => (draft.numberedAt ? [{ draft, at: draft.numberedAt }] : []))
      .sort((a, b) => b.at.localeCompare(a.at))
      .map(({ draft }, index) => [draft, `${shop.code}-${history.lastJob - index}`]),
  );

  const calls: CallEvent[] = [];
  const jobs: Job[] = [];
  const offers = new Map<string, Offers>();
  for (const [index, draft] of drafts.entries()) {
    const id = `${shop.code}-C${history.lastCall - index}`;
    const jobId = draft.job ? (jobIds.get(draft) ?? null) : null;
    calls.push({ id, ...draft.call, jobId });
    if (!draft.job || !jobId) continue;
    jobs.push({ id: jobId, callId: id, ...draft.job });
    if (draft.offers) offers.set(jobId, draft.offers);
  }
  return { calls, jobs, offers };
}

/**
 * Keeps every tech in one place at a time. The plan says who took each visit, and in an ordinary month
 * its rows leave everybody room. A holiday can still push two visits into one morning. Then it goes the
 * way it does on the board: whoever called later was offered the next times that somebody was free.
 */
function settleVisits(drafts: readonly Draft[], shop: Shop, settings: ShopSettings): void {
  const board: NonNullable<Draft["job"]>[] = [];
  for (const draft of drafts.toReversed()) {
    const { call, job, offers } = draft;
    if (job?.status !== "booked" || !job.slot || !job.techId || !offers) continue;
    if (!isFree(job.techId, job.slot, board)) {
      const { urgency, issueId } = job;
      const later = offerSlots({
        shop,
        settings,
        jobs: board,
        urgency,
        issueId,
        calledAt: call.at,
      });
      const taken = later[job.slot.start === offers[0].slot.start ? 0 : 1];
      draft.offers = later;
      job.slot = taken.slot;
      job.techId = taken.tech?.id ?? job.techId;
    }
    board.push(job);
  }
}

function draftsOf(
  { recovered, quiet, answered, spam }: MonthPlan,
  shop: Shop,
  settings: ShopSettings,
  when: Calendar,
): Draft[] {
  return [
    ...recovered.map((plan) => recoveredCall(plan, shop, settings, when(plan))),
    ...quiet.map((plan) => quietCall(plan, shop, when(plan))),
    ...answered.map((plan) => answeredCall(plan, shop, when(plan))),
    ...spam.map((plan) => spamCall(plan, shop, when(plan))),
  ];
}

/** "416 27" as the log shows it. */
function masked(tel: string): string {
  const [area, last] = tel.split(" ");
  return `${area}-•••-••${last}`;
}

const COMMON = {
  jobId: null,
  source: "seed",
  scenarioId: null,
  thread: null,
} satisfies Partial<CallEvent>;

function recoveredCall(
  plan: RecoveredPlan,
  shop: Shop,
  settings: ShopSettings,
  calledAt: LocalIso,
): Draft {
  const createdAt = addSeconds(calledAt, plan.text + plan.took);
  const { issue, note, jobNote } = storyOn(plan, calledAt, shop.region);
  const { rules, highValueThreshold } = settings.escalation;
  const value = jobValue({ issueId: issue, valueOverride: null }, settings);
  // Worked out as if the board were empty. The plan already says who took the visit.
  const offers = offerSlots({
    shop,
    settings,
    jobs: [],
    urgency: plan.urgency,
    issueId: issue,
    calledAt,
  });

  return {
    call: {
      ...COMMON,
      shopId: shop.id,
      at: calledAt,
      disposition: plan.voicemail ? "voicemail" : "missed",
      caller: { firstName: plan.name, maskedNumber: masked(plan.tel), area: plan.area },
      issueId: issue,
      urgency: plan.urgency,
      durationSec: plan.ring,
      textBackSec: plan.text,
      replied: true,
      result: "job",
      note,
    },
    job: {
      shopId: shop.id,
      createdAt,
      status: plan.status,
      issueId: issue,
      urgency: plan.urgency,
      customer: plan.name,
      area: plan.area,
      address: plan.address ?? null,
      slot: plan.pick ? offers[plan.pick === 1 ? 0 : 1].slot : null,
      techId: plan.tech ?? null,
      note: jobNote,
      rescheduled: plan.moved ?? false,
      ownerAlerted:
        (rules.emergency && plan.urgency === "emergency") ||
        (rules.high_value && value >= highValueThreshold) ||
        (plan.alert !== undefined && rules[plan.alert]),
      valueOverride: null,
      source: "seed",
    },
    offers,
    numberedAt: createdAt,
  };
}

function quietCall(plan: QuietPlan, shop: Shop, calledAt: LocalIso): Draft {
  return {
    call: {
      ...COMMON,
      shopId: shop.id,
      at: calledAt,
      disposition: plan.voicemail ? "voicemail" : "missed",
      caller: {
        firstName: plan.name ?? null,
        maskedNumber: masked(plan.tel),
        area: plan.area ?? null,
      },
      issueId: plan.issue ?? null,
      urgency: "none",
      durationSec: plan.ring,
      textBackSec: plan.text,
      replied: plan.said !== undefined,
      result: plan.result,
      note: plan.note,
    },
    job: null,
    offers: null,
    numberedAt: null,
  };
}

function answeredCall(plan: AnsweredPlan, shop: Shop, calledAt: LocalIso): Draft {
  return {
    call: {
      ...COMMON,
      shopId: shop.id,
      at: calledAt,
      disposition: "answered",
      caller: { firstName: plan.name, maskedNumber: masked(plan.tel), area: plan.area },
      issueId: plan.issue ?? null,
      urgency: plan.urgency ?? "none",
      durationSec: plan.talk,
      textBackSec: null,
      replied: false,
      result: "answered",
      note: plan.note,
    },
    job: null,
    offers: null,
    numberedAt: plan.ticket ? addSeconds(calledAt, plan.talk) : null,
  };
}

function spamCall(plan: SpamPlan, shop: Shop, calledAt: LocalIso): Draft {
  return {
    call: {
      ...COMMON,
      shopId: shop.id,
      at: calledAt,
      disposition: "spam",
      caller: { firstName: null, maskedNumber: masked(plan.tel), area: null },
      issueId: null,
      urgency: "none",
      durationSec: plan.ring,
      textBackSec: null,
      replied: false,
      result: "screened",
      note: plan.note,
    },
    job: null,
    offers: null,
    numberedAt: null,
  };
}
