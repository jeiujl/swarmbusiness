import type {
  CallType,
  EscalationTrigger,
  JobStatus,
  LostReason,
  ProspectStage,
  ProspectTryResult,
  RecoveryOutcome,
  TestCallResult,
  TrackStage,
  Trade,
  Urgency,
} from "./types";

/** Every user-facing name for an enum lives here so screens, exports and the API agree. */

export const URGENCY_LABEL: Record<Urgency, string> = {
  emergency: "Emergency",
  same_day: "Same day",
  routine: "Routine",
  none: "Not a job",
};

export const JOB_STATUS_LABEL: Record<JobStatus, string> = {
  booked: "Booked",
  needs_callback: "Needs callback",
  quote_sent: "Quote sent",
  lost: "Lost",
};

export const LOST_REASON_LABEL: Record<LostReason, string> = {
  went_elsewhere: "Went with another shop",
  too_expensive: "Price was too high",
  never_reached: "Never got hold of them",
  not_our_work: "Not work we do",
  too_far: "Too far to drive",
  no_longer_needed: "No longer needed",
};

export const CALL_TYPE_LABEL: Record<CallType, string> = {
  answered: "Answered",
  missed_on_job: "Missed on a job",
  missed_after_hours: "Missed after hours",
  voicemail: "Voicemail",
  spam: "Spam",
};

export const OUTCOME_LABEL: Record<RecoveryOutcome, string> = {
  answered: "Answered live",
  booked: "Booked",
  quote_sent: "Quote sent",
  needs_callback: "Needs callback",
  lost: "Lost",
  no_reply: "No reply",
  wrong_number: "Wrong number",
  opted_out: "Opted out",
  screened: "Screened out",
};

export const TRADE_LABEL: Record<Trade, string> = {
  plumbing: "Plumbing",
  hvac: "HVAC",
  roofing: "Roofing",
  electrical: "Electrical",
  restoration: "Restoration",
};

/** The person who shows up, for sentences like "the next plumber on Google". */
export const TRADE_WORKER: Record<Trade, string> = {
  plumbing: "plumber",
  hvac: "HVAC company",
  roofing: "roofer",
  electrical: "electrician",
  restoration: "restoration crew",
};

export const TEST_RESULT_LABEL: Record<TestCallResult, string> = {
  answered: "Answered",
  voicemail: "Voicemail",
  no_answer: "No answer",
};

export const PROSPECT_STAGE_LABEL: Record<ProspectStage, string> = {
  to_contact: "To contact",
  contacted: "Contacted",
  demo_booked: "Demo booked",
  not_a_fit: "Not a fit",
};

export const PROSPECT_TRY_LABEL: Record<ProspectTryResult, string> = {
  no_answer: "No answer",
  call_later: "Call later",
  demo_booked: "Demo booked",
  not_a_fit: "Not a fit",
};

export const TRACK_LABEL: Record<TrackStage, string> = {
  missed: "Missed",
  texted: "Texted back",
  replied: "Replied",
  qualified: "Qualified",
  resolved: "Booked",
};

/** What makes RingBack tell the owner. */
export const ESCALATION_LABEL: Record<EscalationTrigger, string> = {
  emergency: "Emergency",
  angry_caller: "Unhappy customer",
  asks_for_person: "Needs a person",
  high_value: "Big job",
  no_reply: "Went quiet",
};

/** Lamp colours. "off" is an unlit lamp: the job is gone, so nothing glows. */
export type LampTone = "red" | "amber" | "green" | "blue" | "off";

export const JOB_STATUS_LAMP: Record<JobStatus, LampTone> = {
  booked: "green",
  needs_callback: "amber",
  quote_sent: "blue",
  lost: "off",
};

export const PROSPECT_STAGE_LAMP: Record<ProspectStage, LampTone> = {
  to_contact: "amber",
  contacted: "blue",
  demo_booked: "green",
  not_a_fit: "off",
};

export const OUTCOME_LAMP: Record<RecoveryOutcome, LampTone> = {
  answered: "off",
  booked: "green",
  quote_sent: "blue",
  needs_callback: "amber",
  lost: "off",
  no_reply: "off",
  wrong_number: "off",
  opted_out: "off",
  screened: "off",
};

/** Required wherever a conversation is shown. */
export const SIMULATION_LABEL = "Simulated conversations — demo.";
