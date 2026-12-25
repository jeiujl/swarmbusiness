import { getIssue } from "@/data/issues";
import { isAfterHours } from "./hours";
import type {
  CallEvent,
  Caller,
  CallType,
  Job,
  JobPatch,
  RecoveryOutcome,
  ResolvedCall,
  ResolvedJob,
  Shop,
  ShopSettings,
  TrackStage,
} from "./types";

/** What a job is worth: a hand-set price first, then the shop's Settings, then the catalogue. */
export function jobValue(
  job: Pick<Job, "issueId" | "valueOverride">,
  settings: ShopSettings,
): number {
  return (
    job.valueOverride ?? settings.jobValues[job.issueId] ?? getIssue(job.issueId)?.defaultValue ?? 0
  );
}

function callType(call: CallEvent, afterHours: boolean): CallType {
  if (call.disposition !== "missed") return call.disposition;
  return afterHours ? "missed_after_hours" : "missed_on_job";
}

function outcomeOf(call: CallEvent, job: ResolvedJob | null): RecoveryOutcome {
  if (call.result !== "job") return call.result;
  return job?.status ?? "needs_callback";
}

function stageOf(call: CallEvent, job: ResolvedJob | null): TrackStage | null {
  if (call.disposition === "answered" || call.disposition === "spam") return null;
  if (call.textBackSec === null) return "missed";
  if (!call.replied) return "texted";
  if (!job) return "replied";
  return job.status === "booked" ? "resolved" : "qualified";
}

/** Stands in for a problem nobody has named yet, on a ticket for a caller who left no message. */
export const UNKNOWN_ISSUE = "unknown";
/** And for the name. */
export const UNKNOWN_CUSTOMER = "Unknown caller";

/**
 * What somebody found out on the phone belongs in the log as well. Only what the call itself did not
 * know is filled in: the caller's own name stays the one they gave.
 */
function callerOf(call: CallEvent, job: ResolvedJob | null): Caller {
  if (!job || (call.caller.firstName !== null && call.caller.area !== null)) return call.caller;
  const name = job.customer === UNKNOWN_CUSTOMER ? null : job.customer;
  return {
    ...call.caller,
    firstName: call.caller.firstName ?? (name || null),
    area: call.caller.area ?? (job.area || null),
  };
}

export interface Activity {
  /** Newest first. */
  calls: ResolvedCall[];
  /** Newest first. */
  jobs: ResolvedJob[];
}

/**
 * Joins calls, jobs, Settings and board edits into the only shape screens read. Because type, value
 * and outcome are derived here and never stored, changing business hours or a job value in Settings
 * moves the board, the log, the dashboard and the report together.
 */
export function resolveActivity(input: {
  shop: Shop;
  settings: ShopSettings;
  calls: readonly CallEvent[];
  jobs: readonly Job[];
  patches?: Readonly<Record<string, JobPatch>>;
}): Activity {
  const { shop, settings, patches = {} } = input;
  const callById = new Map(input.calls.map((call) => [call.id, call]));
  const techNames = new Map(shop.techs.map((tech) => [tech.id, tech.name]));

  const jobs = input.jobs
    .map((raw): ResolvedJob => {
      const job: Job = { ...raw, ...patches[raw.id] };
      const call = callById.get(job.callId);
      return {
        ...job,
        issueLabel: getIssue(job.issueId)?.label ?? "Service call",
        value: jobValue(job, settings),
        techName: job.techId ? (techNames.get(job.techId) ?? null) : null,
        afterHours: call ? isAfterHours(call.at, settings) : false,
      };
    })
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id.localeCompare(a.id));

  const jobById = new Map(jobs.map((job) => [job.id, job]));

  const calls = input.calls
    .map((call): ResolvedCall => {
      const job = call.jobId ? (jobById.get(call.jobId) ?? null) : null;
      const afterHours = isAfterHours(call.at, settings);
      const issue = getIssue(job?.issueId ?? call.issueId ?? "");
      return {
        ...call,
        caller: callerOf(call, job),
        issueId: issue?.id ?? call.issueId,
        urgency: job?.urgency ?? call.urgency,
        type: callType(call, afterHours),
        afterHours,
        outcome: outcomeOf(call, job),
        issueLabel: issue?.label ?? null,
        job,
        value: job?.value ?? null,
        stage: stageOf(call, job),
      };
    })
    .sort((a, b) => b.at.localeCompare(a.at) || b.id.localeCompare(a.id));

  return { calls, jobs };
}
