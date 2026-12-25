/**
 * Domain model shared by every feature.
 *
 * Text fields marked "tokens" may contain {business}, {agent}, {owner}, {city},
 * {phone}, {first}, {service}, {slot}, {prospect}, {caller} and
 * {callerCompany}. Render them through `useFill()` so that personalising the
 * demo for a prospect rewrites every message, script and plan at once.
 */

/* ------------------------------------------------------------------ */
/* Verticals                                                           */
/* ------------------------------------------------------------------ */

export const VERTICAL_IDS = [
  "roofing",
  "medspa",
  "injury-law",
  "auto-body",
  "cleaning",
] as const;
export type VerticalId = (typeof VERTICAL_IDS)[number];

/** Icon names map to components in `components/lead/vertical-icon.tsx`. */
export type VerticalIcon = "roof" | "syringe" | "scale" | "car" | "spray";

export interface VerticalConfig {
  id: VerticalId;
  /** "Roofing & HVAC" */
  label: string;
  /** Fits a phone-width top bar: "Roofing" */
  shortLabel: string;
  icon: VerticalIcon;
  business: BusinessProfile;
  lexicon: Lexicon;
  /** What this trade calls each canonical stage. */
  stageLabels: Record<StageKey, string>;
  services: Service[];
  team: TeamMember[];
  benchmarks: Benchmarks;
  roiDefaults: RoiInputs;
  pricing: VerticalPricing;
  scripts: VerticalScripts;
}

export interface BusinessProfile {
  name: string;
  city: string;
  state: string;
  phone: string;
  ownerName: string;
  ownerRole: string;
  /** Name the AI signs texts with. */
  agentName: string;
  hoursLabel: string;
  /** 24h local hours used for after-hours logic and the booking calendar. */
  openHour: number;
  closeHour: number;
  serviceArea: string;
  /** Shown on quotes where the trade requires it. Obviously fictional: "TACLA000000C (demo)". */
  license?: string;
}

export interface Lexicon {
  /** "homeowner", "patient", "client" */
  customer: string;
  customerPlural: string;
  /** What gets booked: "inspection", "consult", "walkthrough" */
  booking: string;
  bookingPlural: string;
  /** What a win is called: "job", "case", "contract" */
  win: string;
  winPlural: string;
  /** Label for lead.value: "Job value", "Est. fee", "Annual contract" */
  valueLabel: string;
  /** The document with a price on it: "estimate", "treatment plan", "fee agreement", "proposal" */
  quote: string;
  quotePlural: string;
}

export interface Service {
  id: string;
  name: string;
  low: number;
  high: number;
  /** "per roof", "per syringe", "per month" */
  unit: string;
  /** Length of the first appointment for this service. */
  durationMin: number;
  popular?: boolean;
}

export interface TeamMember {
  id: string;
  name: string;
  role: string;
}

export interface Benchmarks {
  avgTicket: number;
  monthlyLeads: number;
  /** 0 to 100 */
  missedPct: number;
  /** 0 to 100, of qualified leads */
  closePct: number;
  /** Typical wait before anyone replied, in minutes, one entry per past lead. */
  beforeResponseMin: number[];
  /** Relative share of leads arriving in each local hour, 24 numbers from midnight. */
  leadsByHour: number[];
}

/* ------------------------------------------------------------------ */
/* Leads and their history                                             */
/* ------------------------------------------------------------------ */

export const STAGE_KEYS = [
  "new",
  "qualified",
  "booked",
  "quoted",
  "won",
  "lost",
] as const;
export type StageKey = (typeof STAGE_KEYS)[number];

export type LeadSource =
  | "missed_call"
  | "web_form"
  | "google_ads"
  | "facebook"
  | "referral"
  | "chat";

export type Urgency = "now" | "this_week" | "flexible";

/**
 * Not everyone who contacts a business is a lead.
 * `lead`     a sales enquiry; the only kind that appears on the board and in KPIs
 * `customer` someone they already work for, usually with a problem or a question
 * `other`    job seekers, vendors, wrong numbers and robocalls
 */
export const CONTACT_KINDS = ["lead", "customer", "other"] as const;
export type ContactKind = (typeof CONTACT_KINDS)[number];

/** How we know we may text this person. `opted_out` blocks every text, AI or human. */
export type TextConsent = "called_us" | "form_checkbox" | "texted_us" | "verbal" | "opted_out";

export interface QualAnswer {
  /** "Homeowner?" */
  label: string;
  /** "Yes, owns since 2014" */
  value: string;
  /** false marks the answer that counts against the lead. */
  ok: boolean;
}

export interface Lead {
  /** Prefixed with its vertical: "roofing_dana-whitlock". */
  id: string;
  verticalId: VerticalId;
  kind: ContactKind;
  name: string;
  /** Set for business customers (always for commercial cleaning). */
  company?: string;
  /** 555-01xx numbers only, which are reserved for fiction. */
  phone: string;
  /** Partly masked, e.g. "dana.wh•••@gmail.com". Empty when they never gave one. */
  email: string;
  textConsent: TextConsent;
  /** Language the customer writes in. The AI answers in the same one. */
  language: "en" | "es";
  city: string;
  address?: string;
  serviceId: string;
  /** One line in plain words: "Active leak over the kitchen after Tuesday's hail". */
  need: string;
  source: LeadSource;
  stage: StageKey;
  /** Whole dollars, in the unit named by lexicon.valueLabel so columns can be added up. */
  value: number;
  /** How the value is made up when one number hides it: "$885 a month", "One-time". */
  valueNote?: string;
  urgency: Urgency;
  /** Epoch ms. */
  createdAt: number;
  lastActivityAt: number;
  /** null while nobody has replied yet. */
  firstResponseMs: number | null;
  answeredBy: "ai" | "human" | null;
  afterHours: boolean;
  /** True once a person takes over the thread. */
  aiPaused: boolean;
  /** Why a person is needed, or undefined when nobody is. */
  needsHuman?: string;
  /** 0 to 100 */
  score: number;
  /** One or two sentences written by the AI for whoever picks this up. */
  summary: string;
  qualification: QualAnswer[];
  assigneeId: string;
  tags: string[];
  /** Same person as another record, usually a call followed by a web form. */
  duplicateOf?: string;
  lostReason?: string;
  unread: number;
  sequence?: SequenceEnrollment;
  /** Created live by the simulator. */
  simulated?: boolean;
}

export interface SequenceEnrollment {
  sequenceId: string;
  /** Index into Sequence.steps of the next touch. */
  stepIndex: number;
  status: "active" | "paused" | "replied" | "finished";
  enrolledAt: number;
}

interface EventBase {
  id: string;
  /** Epoch ms. */
  at: number;
}

export type TimelineEvent =
  | (EventBase & {
      kind: "message";
      channel: "sms" | "email";
      direction: "in" | "out";
      author: "customer" | "ai" | "human";
      /** tokens */
      body: string;
      subject?: string;
      /** Photos and files, described in words: "Photo of the driver-side door". */
      attachments?: string[];
      /** Set only when it did not arrive: "Landline, cannot receive texts". */
      failedReason?: string;
    })
  | (EventBase & {
      kind: "call";
      direction: "in" | "out";
      outcome: "missed" | "answered" | "voicemail";
      durationSec?: number;
      note?: string;
    })
  | (EventBase & {
      kind: "form";
      formName: string;
      fields: { label: string; value: string }[];
    })
  | (EventBase & { kind: "stage"; from: StageKey | null; to: StageKey; by: "ai" | "human" })
  | (EventBase & { kind: "booking"; appointmentId: string; label: string })
  | (EventBase & { kind: "quote"; quoteId: string; action: QuoteAction; label: string })
  | (EventBase & { kind: "consent"; to: TextConsent; note: string })
  | (EventBase & { kind: "note"; author: string; body: string })
  | (EventBase & {
      /** One step of the AI's first response, kept so the run can be replayed. */
      kind: "ai_step";
      label: string;
      detail: string;
      /** Offset from the moment the lead arrived. */
      atMs: number;
    });

/** Distributive so each event shape keeps its own fields. */
export type NewTimelineEvent = TimelineEvent extends infer E
  ? E extends TimelineEvent
    ? Omit<E, "id">
    : never
  : never;

export interface Appointment {
  id: string;
  leadId: string | null;
  /** "Roof inspection" */
  title: string;
  customer: string;
  assigneeId: string;
  startAt: number;
  durationMin: number;
  location: string;
  status: "held" | "confirmed" | "done" | "no_show" | "cancelled";
  bookedBy: "ai" | "human";
}

/* ------------------------------------------------------------------ */
/* Quotes                                                              */
/* ------------------------------------------------------------------ */

export type QuoteStatus = "draft" | "sent" | "viewed" | "accepted" | "declined" | "expired";
export type QuoteAction = Exclude<QuoteStatus, "draft">;

export interface QuoteItem {
  id: string;
  description: string;
  quantity: number;
  /** "square", "hour", "syringe", "month" */
  unit: string;
  /** Dollars, may have cents. */
  unitPrice: number;
}

/** Called an estimate, proposal, treatment plan or fee agreement depending on the trade. */
export interface Quote {
  id: string;
  leadId: string;
  /** "EST-2041" */
  number: string;
  status: QuoteStatus;
  items: QuoteItem[];
  /** Shown under the total: deposit, exclusions, what happens next. */
  terms: string;
  createdAt: number;
  sentAt: number | null;
  viewedAt: number | null;
  decidedAt: number | null;
  validDays: number;
}

/* ------------------------------------------------------------------ */
/* Sequences                                                           */
/* ------------------------------------------------------------------ */

export type SequenceChannel = "sms" | "email" | "call_task";

export interface SequenceStep {
  id: string;
  channel: SequenceChannel;
  /** Minutes after enrolment. */
  offsetMin: number;
  subject?: string;
  /** tokens */
  body: string;
}

export interface Sequence {
  id: string;
  name: string;
  /** "Estimate sent, no reply for 24 hours" */
  trigger: string;
  goal: string;
  active: boolean;
  steps: SequenceStep[];
  /** Last 90 days. */
  stats: { enrolled: number; replied: number; booked: number; revenue: number };
}

/* ------------------------------------------------------------------ */
/* Scripts and pricing                                                 */
/* ------------------------------------------------------------------ */

export const BEAT_KEYS = ["hook", "proof", "board", "money", "ask"] as const;
export type BeatKey = (typeof BEAT_KEYS)[number];

/** One slice of the 60-second pitch. Timing and route live in `lib/present/beats.ts`. */
export interface PitchBeat {
  key: BeatKey;
  /** "The call you missed" */
  title: string;
  /** Lines to read aloud, one breath each. tokens */
  say: string[];
  /** What to point at on the screen while saying it. */
  cue: string;
}

export interface Objection {
  id: string;
  /** The owner's words. */
  says: string;
  /** tokens */
  reply: string;
  /** The question that hands the conversation back. tokens */
  ask: string;
}

export interface AiScript {
  /** First text after a missed call. tokens */
  missedCall: string;
  /** First text after a web lead. tokens */
  webLead: string;
  /** tokens */
  afterHours: string;
  questions: { ask: string; why: string }[];
  /** tokens */
  booking: string;
  /** tokens */
  handoff: string;
  /** Things the AI refuses to do in this trade. */
  neverDoes: string[];
}

export interface VerticalScripts {
  /** Exactly one entry per BEAT_KEYS, in that order. */
  pitch: PitchBeat[];
  /** If a gatekeeper answers. tokens */
  gatekeeper: string;
  /** Voicemail under 20 seconds. tokens */
  voicemail: string;
  objections: Objection[];
  ai: AiScript;
}

export interface PricingPlan {
  id: string;
  name: string;
  monthly: number;
  setup: number;
  /** Who it is for, in one line. */
  bestFor: string;
  features: string[];
  recommended?: boolean;
}

export interface VerticalPricing {
  plans: PricingPlan[];
  /** Plain-language terms, e.g. trial length and cancellation. */
  terms: string;
}

/* ------------------------------------------------------------------ */
/* ROI                                                                 */
/* ------------------------------------------------------------------ */

export interface RoiInputs {
  monthlyLeads: number;
  /** Share of leads nobody answers in time, 0 to 100. */
  missedPct: number;
  /** Share of those PulseDesk gets back into a conversation, 0 to 100. */
  recoveryPct: number;
  /** Share of recovered conversations that become paying work, 0 to 100. */
  closePct: number;
  avgTicket: number;
  /** Gross margin, 0 to 100. */
  marginPct: number;
  planMonthly: number;
}

/* ------------------------------------------------------------------ */
/* Metrics                                                             */
/* ------------------------------------------------------------------ */

export type KpiKey = "recovered" | "response" | "booked" | "pipeline" | "captured";
export type KpiFormat = "money" | "ms" | "percent" | "count";

export interface Kpi {
  key: KpiKey;
  label: string;
  value: number;
  format: KpiFormat;
  /** Percent change against the previous 30 days. */
  deltaPct: number;
  goodWhen: "up" | "down";
  /** 12 points, oldest first. */
  spark: number[];
  /** What the number counts, in one plain sentence. */
  hint: string;
}

export interface DayStat {
  /** Local midnight, epoch ms. */
  date: number;
  leads: number;
  missed: number;
  booked: number;
  recovered: number;
}

/** One lead on the first-response strip. */
export interface ResponseSample {
  id: string;
  leadId: string | null;
  label: string;
  ms: number;
  group: "now" | "before";
}

/* ------------------------------------------------------------------ */
/* Persisted workspace                                                 */
/* ------------------------------------------------------------------ */

export interface Workspace {
  /** Every contact, whatever its kind. */
  leads: Record<string, Lead>;
  /** Card order on the board. Each id with kind "lead" appears exactly once, and nothing else. */
  board: Record<StageKey, string[]>;
  /** Oldest first, keyed by lead id. */
  events: Record<string, TimelineEvent[]>;
  appointments: Appointment[];
  quotes: Quote[];
  sequences: Sequence[];
  roi: RoiInputs;
}

/** Filled in before a call so the demo carries the prospect's own name. */
export interface Prospect {
  business: string;
  contact: string;
  city: string;
  callerName: string;
  callerCompany: string;
}

export type Tone = "neutral" | "answered" | "waiting" | "missed" | "info";
