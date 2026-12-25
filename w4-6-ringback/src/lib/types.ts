/**
 * RingBack domain model.
 *
 * This is the contract every layer shares: seed data, the simulator engine, the UI, the exports
 * and the API/database schema. It has no runtime dependencies and makes no browser or server
 * assumptions, so it can be imported from anywhere.
 */

/* ------------------------------------------------------------------ */
/* Primitives                                                          */
/* ------------------------------------------------------------------ */

/**
 * Local wall-clock time with no zone, e.g. "2026-12-25T19:42:10". A shop thinks in its own clock,
 * so RingBack does too. Never append "Z"; always read it with `parseLocal` from lib/time.
 */
export type LocalIso = string;

/** Local calendar day, e.g. "2026-12-25". */
export type DayKey = string;

/** 24-hour clock time, "HH:MM" or "HH:MM:SS". */
export type ClockTime = string;

export type ShopId = string;

/** The three seeded shops, in switcher order. */
export const DEMO_SHOP_IDS = ["northline", "summit", "redcedar"] as const;
export type DemoShopId = (typeof DEMO_SHOP_IDS)[number];

export const TRADES = ["plumbing", "hvac", "roofing", "electrical", "restoration"] as const;
export type Trade = (typeof TRADES)[number];

export const URGENCIES = ["emergency", "same_day", "routine", "none"] as const;
/** "none" is for calls that were never a job: wrong numbers and spam. */
export type Urgency = (typeof URGENCIES)[number];

export const JOB_STATUSES = ["booked", "needs_callback", "quote_sent", "lost"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

export const CALL_DISPOSITIONS = ["answered", "missed", "voicemail", "spam"] as const;
/** What the phone system saw. Whether a miss was after hours is derived, not stored. */
export type CallDisposition = (typeof CALL_DISPOSITIONS)[number];

export const CALL_TYPES = [
  "answered",
  "missed_on_job",
  "missed_after_hours",
  "voicemail",
  "spam",
] as const;
/** What the owner sees. Derived from the disposition plus the shop's business hours. */
export type CallType = (typeof CALL_TYPES)[number];

export const RECOVERY_OUTCOMES = [
  "answered",
  "booked",
  "quote_sent",
  "needs_callback",
  "lost",
  "no_reply",
  "wrong_number",
  "opted_out",
  "screened",
] as const;
export type RecoveryOutcome = (typeof RECOVERY_OUTCOMES)[number];

export const TRACK_STAGES = ["missed", "texted", "replied", "qualified", "resolved"] as const;
/** The five lamps on the recovery track, left to right. */
export type TrackStage = (typeof TRACK_STAGES)[number];

/* ------------------------------------------------------------------ */
/* Shops and settings                                                  */
/* ------------------------------------------------------------------ */

export interface Tech {
  id: string;
  /** First name and last initial, the way it is written on a board magnet: "Marco D." */
  name: string;
  role: string;
  /** Takes after-hours dispatches. Every shop has at least two. */
  onCall: boolean;
}

export interface Shop {
  id: ShopId;
  name: string;
  /** What people call it in a sentence: "Northline". */
  shortName: string;
  trade: Trade;
  city: string;
  region: string;
  /** Prefix for call and job numbers, e.g. "NL" gives NL-4131. */
  code: string;
  techs: Tech[];
  /** Set on the shop a rep has made up for a prospect. The three demo shops do not have it. */
  guest?: GuestProfile;
}

/** The id of the one shop a rep can add. */
export const GUEST_SHOP_ID = "guest";

/**
 * What a rep types to put a prospect's name on the demo. The crew, the calls and the scripts are those
 * of the demo shop in the same trade, moved to the prospect's town. It never leaves the browser.
 */
export interface GuestProfile {
  name: string;
  trade: Trade;
  city: string;
  /** Two letters: a province or a state. Decides which public holidays the office closes for. */
  region: string;
  /** Three digits. Every caller in the demo gets a number in it. */
  areaCode: string;
  /** Blank when the rep does not know it. */
  ownerName: string;
  /** Places the shop drives to. Blank gives it the usual ends of a town. */
  areas: string[];
  /** A town it does not drive to, for the call RingBack turns down. */
  outside: string;
}

export interface Issue {
  id: string;
  trade: Trade;
  /** "Burst pipe" */
  label: string;
  defaultUrgency: Exclude<Urgency, "none">;
  /** Demo estimate in dollars. Owners edit the live figure in Settings. */
  defaultValue: number;
}

export interface DayHours {
  open: boolean;
  from: ClockTime;
  to: ClockTime;
}

/** Indexed by `Date.getDay()`: 0 is Sunday. */
export type WeekHours = [DayHours, DayHours, DayHours, DayHours, DayHours, DayHours, DayHours];

/** Three provinces, what every province has in common, and the United States. See lib/holidays. */
export const HOLIDAY_CALENDARS = ["ON", "AB", "BC", "CANADA", "US"] as const;
export type HolidayCalendar = (typeof HOLIDAY_CALENDARS)[number];

/** Everything it takes to say whether the office is open. Settings hold it, lib/hours reads it. */
export interface OpeningTimes {
  hours: WeekHours;
  /** Whose public holidays the office closes for. Null when it opens on them like any other day. */
  holidays: HolidayCalendar | null;
}

export interface IntakeQuestion {
  id: string;
  /** Field name on the work order: "Main shutoff". */
  label: string;
  /** The text RingBack sends. */
  text: string;
  enabled: boolean;
  /** Added by the owner in Settings. */
  custom: boolean;
  /** What the simulated caller answers to a custom question. Unused for built-in questions. */
  demoReply: string;
}

export const ESCALATION_TRIGGERS = [
  "emergency",
  "angry_caller",
  "asks_for_person",
  "high_value",
  "no_reply",
] as const;
export type EscalationTrigger = (typeof ESCALATION_TRIGGERS)[number];

export interface EscalationSettings {
  ownerName: string;
  /** Masked, same format as caller numbers. */
  ownerNumber: string;
  rules: Record<EscalationTrigger, boolean>;
  /** Dollar threshold for the `high_value` rule. */
  highValueThreshold: number;
  /** Minutes of silence before the `no_reply` rule fires. */
  noReplyMinutes: number;
}

export interface ShopSettings extends OpeningTimes {
  /** First text. Supports {shop}, {owner} and {opens} (next opening time). */
  greetings: { afterHours: string; onJob: string };
  intakeQuestions: IntakeQuestion[];
  /** Matched as whole words, case-insensitive, with common endings and negation handled. */
  emergencyKeywords: string[];
  escalation: EscalationSettings;
  /** Neighbourhoods and towns the shop drives to. */
  serviceAreas: string[];
  /** Dollars by issue id. Drives every value shown in the app. */
  jobValues: Record<string, number>;
}

/* ------------------------------------------------------------------ */
/* Calls, jobs, conversations                                          */
/* ------------------------------------------------------------------ */

export interface Caller {
  /** First name only. Null when the caller never gave one. */
  firstName: string | null;
  /** Masked on purpose, e.g. "416-•••-••27". Full numbers never reach the client. */
  maskedNumber: string;
  /** Neighbourhood or town. Null when unknown. */
  area: string | null;
}

export interface ThreadMessage {
  id: string;
  from: "ringback" | "caller" | "system";
  text: string;
  at: LocalIso;
  /** Emergency keywords found in this message, spelled the way the caller typed them. */
  keywords?: string[];
  /** Caption for a photo the caller attached. The demo draws a placeholder card. */
  photo?: string;
}

/** How a call ended when it did not simply defer to a job on the board. */
export const CALL_RESULTS = [
  "answered",
  "job",
  "no_reply",
  "wrong_number",
  "opted_out",
  "screened",
] as const;
export type CallResult = (typeof CALL_RESULTS)[number];

export interface CallEvent {
  /** e.g. "NL-C2041" */
  id: string;
  shopId: ShopId;
  /** The moment it was answered or missed. */
  at: LocalIso;
  disposition: CallDisposition;
  caller: Caller;
  issueId: string | null;
  urgency: Urgency;
  /** Talk time for answered calls, ring time for everything else. */
  durationSec: number;
  /** Seconds from the missed call to the first text. Null when no text went out. */
  textBackSec: number | null;
  /** The caller texted back at least once. */
  replied: boolean;
  /** "job" defers to the linked job's status, so the board and the log can never disagree. */
  result: CallResult;
  jobId: string | null;
  /** One trade-literate line about the call. */
  note: string;
  source: "seed" | "simulated";
  scenarioId: string | null;
  /** Stored for simulated calls. Seeded threads are rebuilt on demand by `buildSeedThread`. */
  thread: ThreadMessage[] | null;
}

export interface ArrivalSlot {
  start: LocalIso;
  /** Length of the arrival window in minutes. */
  windowMin: number;
}

export interface Job {
  /** e.g. "NL-4131" */
  id: string;
  shopId: ShopId;
  callId: string;
  /** When RingBack recovered it. */
  createdAt: LocalIso;
  status: JobStatus;
  issueId: string;
  urgency: Exclude<Urgency, "none">;
  /** Customer first name. */
  customer: string;
  area: string;
  address: string | null;
  slot: ArrivalSlot | null;
  techId: string | null;
  /** What the tech needs to know before knocking. */
  note: string;
  /**
   * An existing visit that was moved. It stays on the board but never counts as recovered
   * revenue, because the shop had already won it.
   */
  rescheduled: boolean;
  ownerAlerted: boolean;
  /** Set when someone prices this job by hand. Otherwise the value comes from Settings. */
  valueOverride: number | null;
  /** "by_hand" is a ticket somebody opened for a call that had none, to ring the caller back. */
  source: "seed" | "simulated" | "by_hand";
}

/** What people can change about a job, including what they only find out on the phone. */
export type JobPatch = Partial<
  Pick<
    Job,
    | "status"
    | "techId"
    | "slot"
    | "note"
    | "valueOverride"
    | "customer"
    | "area"
    | "address"
    | "issueId"
    | "urgency"
  >
>;

/* ------------------------------------------------------------------ */
/* What people do with a job once it is on the board                   */
/* ------------------------------------------------------------------ */

export const JOB_LOG_KINDS = [
  "call",
  "text",
  "quote",
  "status",
  "moved",
  "assigned",
  "price",
  "note",
] as const;
export type JobLogKind = (typeof JOB_LOG_KINDS)[number];

/** One line in a job's history, in the past tense: "Called Marek, left a voicemail." */
export interface JobLogEntry {
  at: LocalIso;
  kind: JobLogKind;
  text: string;
}

export interface QuoteLine {
  label: string;
  /** Dollars. A discount is negative. */
  amount: number;
}

/** A written price. RingBack never invents one: it starts from the job value in Settings. */
export interface Quote {
  lines: QuoteLine[];
  /** Last day the price holds. */
  validUntil: DayKey;
  /** What the customer should know: "Price holds if the shutoff works." */
  note: string;
  /** When it was marked as sent. Nothing leaves the demo. */
  sentAt: LocalIso;
}

export const LOST_REASONS = [
  "went_elsewhere",
  "too_expensive",
  "never_reached",
  "not_our_work",
  "too_far",
  "no_longer_needed",
] as const;
export type LostReason = (typeof LOST_REASONS)[number];

/** Everything about a job that is not on its ticket. Kept apart from the job, which stays small. */
export interface JobFile {
  /** Oldest first. Only what was done by hand: how the call came in is in the call log. */
  log: JobLogEntry[];
  quote: Quote | null;
  /** Only means something while the job is Lost. */
  lostReason: LostReason | null;
  /** When somebody said they would ring again. Only means something while a callback is due. */
  callAt: LocalIso | null;
}

/* ------------------------------------------------------------------ */
/* Derived views. Built by lib/resolve; components read only these.     */
/* ------------------------------------------------------------------ */

export interface ResolvedJob extends Job {
  issueLabel: string;
  value: number;
  techName: string | null;
  /** The call that produced it came in outside business hours. */
  afterHours: boolean;
}

export interface ResolvedCall extends CallEvent {
  type: CallType;
  afterHours: boolean;
  outcome: RecoveryOutcome;
  issueLabel: string | null;
  job: ResolvedJob | null;
  /** Job value when there is a job, else null. */
  value: number | null;
  /** Furthest lamp lit on the recovery track. Null for answered and spam calls. */
  stage: TrackStage | null;
}

/* ------------------------------------------------------------------ */
/* Scenarios: a small script language the engine plays against Settings */
/* ------------------------------------------------------------------ */

export const SCENARIO_KINDS = [
  "emergency",
  "same_day",
  "quote_request",
  "reschedule",
  "price_shopper",
  "wrong_number",
  "angry_customer",
  "out_of_area",
  "wants_a_person",
  "went_quiet",
  "opt_out",
  "safety_hazard",
  "tenant",
  "repeat_caller",
  "commercial",
  "other_language",
  "insurance",
  "warranty",
] as const;
export type ScenarioKind = (typeof SCENARIO_KINDS)[number];

export interface IntakeAnswer {
  /** What the caller texts. */
  reply: string;
  /** How RingBack writes it on the work order. */
  record: string;
  /** Seconds the caller takes to answer. */
  afterSec: number;
  /** Optional lead-in RingBack adds before the next line: "Got it." */
  ack?: string;
  photo?: string;
}

/**
 * Text fields accept tokens the engine fills at run time:
 *   {shop} {owner} {name} {opens} {tech} {job} {value} {low} {high}
 *   {slot} {slotA} {slotB}   a slot as RingBack says it: "8:30 PM tonight"
 *   {timeA} {timeB}          the same slot as a caller types it: "8:30"
 * `{low}` and `{high}` are the job value minus and plus 15%, rounded to $5.
 */
export type ScriptStep =
  /** First text. The engine picks the after-hours or on-job greeting from business hours. */
  | { do: "greet" }
  | { do: "caller"; text: string; afterSec: number; photo?: string }
  | { do: "say"; text: string }
  /**
   * Asks every enabled intake question in Settings order. A built-in question with no answer here
   * does not apply to this caller and is skipped. Custom questions are always asked and answered
   * with their `demoReply`.
   */
  | { do: "intake"; answers: Record<string, IntakeAnswer> }
  /** Scores everything the caller has said against the emergency keywords in Settings. */
  | { do: "classify"; fallback: Exclude<Urgency, "none">; because: string }
  /** Outside the service area the run ends here: decline, caller reply, status Lost. */
  | { do: "check_area"; declineText: string; callerReply: string }
  /** Fires only when the matching rule is switched on in Settings. */
  | { do: "escalate"; trigger: EscalationTrigger; summary: string }
  /** Offers two slots chosen by urgency, business hours and who is free. */
  | { do: "offer_slots"; text: string; pick: 0 | 1; reply: string; afterSec: number }
  | { do: "book"; text: string; rescheduled?: boolean }
  | { do: "quote"; text: string }
  | { do: "callback"; text: string; withinMin: number }
  | {
      do: "close";
      result: "lost" | "wrong_number" | "no_reply" | "opted_out";
      text?: string;
      note: string;
    };

export interface Scenario {
  id: string;
  shopId: ShopId;
  kind: ScenarioKind;
  /** Row in the picker: "Burst pipe under the sink". */
  title: string;
  /** One line of context for the picker and the pitch. */
  setup: string;
  /** Page headline before the run. Accepts {time}, {shop} and {value}. */
  hook: { headline: string; sub: string };
  caller: { firstName: string; maskedNumber: string; area: string; address: string };
  issueId: string | null;
  /** Local time the call is missed, with seconds. The day is always the demo day. */
  missedAt: ClockTime;
  ringSec: number;
  textBackSec: number;
  /** Urgency under default settings. Drives the flag in the picker. */
  expectedUrgency: Urgency;
  steps: ScriptStep[];
  /** Note printed on the ticket. */
  jobNote: string;
}

/* ------------------------------------------------------------------ */
/* Simulator output                                                    */
/* ------------------------------------------------------------------ */

export interface WorkOrder {
  jobId: string | null;
  caller: string;
  maskedNumber: string;
  problem: string;
  urgency: Urgency;
  urgencyReason: string;
  matchedKeywords: string[];
  address: string;
  area: string;
  inArea: boolean;
  /** Intake answers in the order they were given. */
  details: { id: string; label: string; value: string }[];
  slotsOffered: ArrivalSlot[];
  slotPicked: ArrivalSlot | null;
  techName: string | null;
  ownerAlert: string | null;
  value: number | null;
  status: JobStatus | null;
  /** Shown when the run ends without a job: "Wrong number. No job created." */
  closing: string | null;
}

export const SIM_EVENT_KINDS = [
  "ring",
  "missed",
  "message",
  "classified",
  "area_checked",
  "owner_alerted",
  "slots_offered",
  "job_created",
  "closed",
] as const;
export type SimEventKind = (typeof SIM_EVENT_KINDS)[number];

export interface SimEvent {
  id: string;
  kind: SimEventKind;
  /** Seconds after the missed call on the caller's clock. Negative while the phone rings. */
  offsetSec: number;
  at: LocalIso;
  /** Position on the playback clock at 1x, in milliseconds from pressing the button. */
  playAtMs: number;
  /** The lamp this event lights, if any. */
  lights: TrackStage | null;
  message: ThreadMessage | null;
  /** Work-order fields this event fills in. Later events overwrite earlier ones key by key. */
  fills: Partial<WorkOrder>;
  /** Plain sentence for the activity log and screen readers. */
  summary: string;
}

export interface SimRun {
  id: string;
  scenarioId: string;
  shopId: ShopId;
  missedAt: LocalIso;
  afterHours: boolean;
  textBackSec: number;
  /** Next opening after the missed call. Null when the shop was open. */
  opensAt: LocalIso | null;
  events: SimEvent[];
  totalMs: number;
  /** The records a finished run adds to the log and the board. */
  call: CallEvent;
  job: Job | null;
}

/* ------------------------------------------------------------------ */
/* Prospecting                                                         */
/* ------------------------------------------------------------------ */

export const TEST_CALL_RESULTS = ["answered", "voicemail", "no_answer"] as const;
export type TestCallResult = (typeof TEST_CALL_RESULTS)[number];

export interface TestCall {
  at: LocalIso;
  result: TestCallResult;
  rings: number;
  /** What the tester heard: "Voicemail full. Greeting says call back at 8 AM." */
  note: string;
}

export interface Prospect {
  id: string;
  /** Fictional business. */
  name: string;
  trade: Trade;
  area: string;
  city: string;
  /** Always on a reserved ".example" domain, or null when the shop has no site. */
  website: string | null;
  reviewCount: number;
  rating: number;
  /** The site or listing advertises 24/7 or emergency service. */
  claims247: boolean;
  onlineBooking: boolean;
  /** Newest first. Every shop was called at least once after 6 PM. */
  testCalls: TestCall[];
}

export interface ScoreReason {
  label: string;
  points: number;
  max: number;
}

export interface RankedProspect extends Prospect {
  rank: number;
  /** 0 to 100. The sum of `reasons`. */
  score: number;
  reasons: ScoreReason[];
}

export const PROSPECT_STAGES = ["to_contact", "contacted", "demo_booked", "not_a_fit"] as const;
/** How far an agency has got with a shop. Set by hand: RingBack contacts nobody. */
export type ProspectStage = (typeof PROSPECT_STAGES)[number];

export const PROSPECT_TRY_RESULTS = [
  "no_answer",
  "call_later",
  "demo_booked",
  "not_a_fit",
] as const;
/** How a call to a prospect went, in the four ways it can. */
export type ProspectTryResult = (typeof PROSPECT_TRY_RESULTS)[number];

/** One call to a prospect, made by whoever works the list. Test calls are something else. */
export interface ProspectTry {
  at: LocalIso;
  result: ProspectTryResult;
}

/** What an agency has written down about one shop. A missing field was never touched. */
export interface ProspectPatch {
  stage?: ProspectStage;
  /** The outreach message, once somebody has changed the wording. */
  draft?: string;
  note?: string;
  /** Oldest first. */
  tries?: ProspectTry[];
  /** When to ring them again. */
  callAt?: LocalIso;
}

/** Whoever is doing the prospecting. Drafts are signed with it. */
export interface AgencyProfile {
  sender: string;
  agency: string;
}

/* ------------------------------------------------------------------ */
/* Reporting                                                           */
/* ------------------------------------------------------------------ */

/** Inclusive on both ends. */
export interface DateRange {
  from: DayKey;
  to: DayKey;
}
