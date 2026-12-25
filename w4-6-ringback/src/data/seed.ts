import { jobValue } from "@/lib/resolve";
import { addSeconds, at } from "@/lib/time";
import type { CallEvent, DayKey, Job, LocalIso, Shop, ShopSettings } from "@/lib/types";
import { historyOf, timesOffered } from "./history";
import {
  resolveDay,
  storyOn,
  type AnsweredPlan,
  type QuietPlan,
  type RecoveredPlan,
  type SpamPlan,
} from "./history/plan";
import { defaultSettings } from "./settings";

export interface Seed {
  calls: CallEvent[];
  jobs: Job[];
}

/** A call before it has a number. Numbers are handed out last, once everything is in order. */
interface Draft {
  call: Omit<CallEvent, "id">;
  job: Omit<Job, "id" | "callId"> | null;
  /** When the call used up a job number. Null when it did not. */
  numberedAt: LocalIso | null;
}

/**
 * Demo history for a shop: the 30 days that end on `demoDay`. The same shop and day always give the
 * same rows, and every day gives the same totals.
 */
export function buildSeed(shop: Shop, demoDay: DayKey): Seed {
  const history = historyOf(shop.id);
  if (!history) return { calls: [], jobs: [] };

  // History happened under factory settings, whatever the owner has changed since.
  const settings = defaultSettings(shop);
  const drafts = [
    ...history.recovered.map((plan) => recovered(plan, shop, settings, demoDay)),
    ...history.quiet.map((plan) => quiet(plan, shop, demoDay)),
    ...history.answered.map((plan) => answered(plan, shop, demoDay)),
    ...history.spam.map((plan) => spam(plan, shop, demoDay)),
  ].sort((a, b) => b.call.at.localeCompare(a.call.at));

  const jobIds = new Map(
    drafts
      .flatMap((draft) => (draft.numberedAt ? [{ draft, at: draft.numberedAt }] : []))
      .sort((a, b) => b.at.localeCompare(a.at))
      .map(({ draft }, index) => [draft, `${shop.code}-${history.lastJob - index}`]),
  );

  const calls: CallEvent[] = [];
  const jobs: Job[] = [];
  for (const [index, draft] of drafts.entries()) {
    const id = `${shop.code}-C${history.lastCall - index}`;
    const jobId = draft.job ? (jobIds.get(draft) ?? null) : null;
    calls.push({ id, ...draft.call, jobId });
    if (draft.job && jobId) jobs.push({ id: jobId, callId: id, ...draft.job });
  }
  return { calls, jobs };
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

function recovered(
  plan: RecoveredPlan,
  shop: Shop,
  settings: ShopSettings,
  demoDay: DayKey,
): Draft {
  const calledAt = at(resolveDay(plan.on, demoDay), plan.at);
  const createdAt = addSeconds(calledAt, plan.text + plan.took);
  const { issue, note, jobNote } = storyOn(plan, calledAt);
  const { rules, highValueThreshold } = settings.escalation;
  const value = jobValue({ issueId: issue, valueOverride: null }, settings);
  const [first, second] = timesOffered(plan, shop, settings, calledAt);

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
      slot: plan.pick ? (plan.pick === 1 ? first : second).slot : null,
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
    numberedAt: createdAt,
  };
}

function quiet(plan: QuietPlan, shop: Shop, demoDay: DayKey): Draft {
  return {
    call: {
      ...COMMON,
      shopId: shop.id,
      at: at(resolveDay(plan.on, demoDay), plan.at),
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
    numberedAt: null,
  };
}

function answered(plan: AnsweredPlan, shop: Shop, demoDay: DayKey): Draft {
  const calledAt = at(resolveDay(plan.on, demoDay), plan.at);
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
    numberedAt: plan.ticket ? addSeconds(calledAt, plan.talk) : null,
  };
}

function spam(plan: SpamPlan, shop: Shop, demoDay: DayKey): Draft {
  return {
    call: {
      ...COMMON,
      shopId: shop.id,
      at: at(resolveDay(plan.on, demoDay), plan.at),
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
    numberedAt: null,
  };
}
