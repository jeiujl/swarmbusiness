/**
 * Decides whether data from outside (an old save, a file somebody picked) can be let in.
 * Knows nothing about the browser, so a server can use it too.
 */

import { VERTICALS, isVerticalId } from "@/lib/data";
import type { Changes } from "@/lib/store/changes";
import {
  CONTACT_KINDS,
  STAGE_KEYS,
  type Appointment,
  type Lead,
  type QualAnswer,
  type Quote,
  type QuoteItem,
  type RoiInputs,
  type Sequence,
  type SequenceEnrollment,
  type SequenceStep,
  type TimelineEvent,
  type VerticalId,
  type Workspace,
} from "@/lib/types";

/** Null when the value is fine, otherwise the path to what is not: ".leads.roofing_x.phone". */
type Check = (value: unknown) => string | null;

/** Lists every field of T, so a field added to the model cannot be forgotten here. */
type Fields<T> = { [K in keyof Required<T>]: Check };

type Unknown = Record<string, unknown>;

export function isObject(value: unknown): value is Unknown {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

const when =
  (isFine: (value: unknown) => boolean): Check =>
  (value) =>
    isFine(value) ? null : "";

const text = when((value) => typeof value === "string");
const flag = when((value) => typeof value === "boolean");
const amount = when((value) => Number.isFinite(value));

/** A point in time this century. Anything else would send date arithmetic astray. */
const CENTURY = [Date.UTC(2000, 0), Date.UTC(2100, 0)];
const moment = when(
  (value) => typeof value === "number" && value >= CENTURY[0] && value < CENTURY[1],
);
const oneOf = (...options: unknown[]) => when((value) => options.includes(value));

const optional =
  (check: Check): Check =>
  (value) =>
    value === undefined ? null : check(value);

const orNull =
  (check: Check): Check =>
  (value) =>
    value === null ? null : check(value);

const each = (check: Check, entries: [string | number, unknown][]): string | null => {
  for (const [key, value] of entries) {
    const problem = check(value);
    if (problem !== null) return `.${key}${problem}`;
  }
  return null;
};

const list =
  (check: Check): Check =>
  (value) =>
    Array.isArray(value) ? each(check, [...value.entries()]) : "";

const record =
  (check: Check): Check =>
  (value) =>
    isObject(value) ? each(check, Object.entries(value)) : "";

const object =
  <T>(fields: Fields<T>): Check =>
  (value) => {
    if (!isObject(value)) return "";
    for (const key in fields) {
      const problem = fields[key](Object.hasOwn(value, key) ? value[key] : undefined);
      if (problem !== null) return `.${key}${problem}`;
    }
    return null;
  };

/* ------------------------------------------------------------------ */
/* The domain model                                                    */
/* ------------------------------------------------------------------ */

const stage = oneOf(...STAGE_KEYS);
const consent = oneOf("called_us", "form_checkbox", "texted_us", "verbal", "opted_out");

const lead = object<Lead>({
  id: text,
  verticalId: when(isVerticalId),
  kind: oneOf(...CONTACT_KINDS),
  name: text,
  company: optional(text),
  phone: text,
  email: text,
  textConsent: consent,
  language: oneOf("en", "es"),
  city: text,
  address: optional(text),
  serviceId: text,
  need: text,
  source: oneOf("missed_call", "web_form", "google_ads", "facebook", "referral", "chat"),
  stage,
  value: amount,
  valueNote: optional(text),
  urgency: oneOf("now", "this_week", "flexible"),
  createdAt: moment,
  lastActivityAt: moment,
  firstResponseMs: orNull(amount),
  answeredBy: oneOf("ai", "human", null),
  afterHours: flag,
  aiPaused: flag,
  needsHuman: optional(text),
  score: amount,
  summary: text,
  qualification: list(object<QualAnswer>({ label: text, value: text, ok: flag })),
  assigneeId: text,
  tags: list(text),
  duplicateOf: optional(text),
  lostReason: optional(text),
  unread: amount,
  sequence: optional(
    object<SequenceEnrollment>({
      sequenceId: text,
      stepIndex: amount,
      status: oneOf("active", "paused", "replied", "finished"),
      enrolledAt: moment,
    }),
  ),
  simulated: optional(flag),
});

type Kind = TimelineEvent["kind"];
type Details<K extends Kind> = Omit<Extract<TimelineEvent, { kind: K }>, "id" | "at" | "kind">;

const DETAILS: { [K in Kind]: Fields<Details<K>> } = {
  message: {
    channel: oneOf("sms", "email"),
    direction: oneOf("in", "out"),
    author: oneOf("customer", "ai", "human"),
    body: text,
    subject: optional(text),
    attachments: optional(list(text)),
    failedReason: optional(text),
  },
  call: {
    direction: oneOf("in", "out"),
    outcome: oneOf("missed", "answered", "voicemail"),
    durationSec: optional(amount),
    note: optional(text),
  },
  form: { formName: text, fields: list(object({ label: text, value: text })) },
  stage: { from: orNull(stage), to: stage, by: oneOf("ai", "human") },
  booking: { appointmentId: text, label: text },
  quote: {
    quoteId: text,
    action: oneOf("sent", "viewed", "accepted", "declined", "expired"),
    label: text,
  },
  consent: { to: consent, note: text },
  note: { author: text, body: text },
  ai_step: { label: text, detail: text, atMs: amount },
};

const EVENTS = new Map<unknown, Check>(
  Object.entries(DETAILS).map(([kind, details]) => [
    kind,
    object<Unknown>({ id: text, at: moment, ...details }),
  ]),
);

const event: Check = (value) => {
  if (!isObject(value)) return "";
  const check = EVENTS.get(value.kind);
  return check ? check(value) : ".kind";
};

const appointment = object<Appointment>({
  id: text,
  leadId: orNull(text),
  title: text,
  customer: text,
  assigneeId: text,
  startAt: moment,
  durationMin: amount,
  location: text,
  status: oneOf("held", "confirmed", "done", "no_show", "cancelled"),
  bookedBy: oneOf("ai", "human"),
});

const quote = object<Quote>({
  id: text,
  leadId: text,
  number: text,
  status: oneOf("draft", "sent", "viewed", "accepted", "declined", "expired"),
  items: list(
    object<QuoteItem>({
      id: text,
      description: text,
      quantity: amount,
      unit: text,
      unitPrice: amount,
    }),
  ),
  terms: text,
  createdAt: moment,
  sentAt: orNull(moment),
  viewedAt: orNull(moment),
  decidedAt: orNull(moment),
  validDays: amount,
});

const sequence = object<Sequence>({
  id: text,
  name: text,
  trigger: text,
  goal: text,
  active: flag,
  steps: list(
    object<SequenceStep>({
      id: text,
      channel: oneOf("sms", "email", "call_task"),
      offsetMin: amount,
      subject: optional(text),
      body: text,
    }),
  ),
  stats: object<Sequence["stats"]>({
    enrolled: amount,
    replied: amount,
    booked: amount,
    revenue: amount,
  }),
});

const board = object<Workspace["board"]>({
  new: list(text),
  qualified: list(text),
  booked: list(text),
  quoted: list(text),
  won: list(text),
  lost: list(text),
});

const roi = object<RoiInputs>({
  monthlyLeads: amount,
  missedPct: amount,
  recoveryPct: amount,
  closePct: amount,
  avgTicket: amount,
  marginPct: amount,
  planMonthly: amount,
});

const RECORDS = {
  leads: record(lead),
  events: record(list(event)),
  appointments: list(appointment),
  quotes: list(quote),
  sequences: list(sequence),
};

const workspaceShape = object<Workspace>({ ...RECORDS, board, roi });

const changesShape = object<Changes>({
  ...RECORDS,
  asOf: moment,
  standsAlone: flag,
  edited: record(list(text)),
  board: optional(board),
  roi: optional(roi),
});

export function isChanges(value: unknown): value is Changes {
  return changesShape(value) === null;
}

/* ------------------------------------------------------------------ */
/* How records point at each other                                     */
/* ------------------------------------------------------------------ */

/** Null when every record points at something that is there. */
function brokenLink(id: VerticalId, workspace: Workspace): string | null {
  const { leads, events, appointments, quotes, sequences } = workspace;
  const { services, team } = VERTICALS[id];
  const isLead = (leadId: string) => Object.hasOwn(leads, leadId);
  const isOnTeam = (memberId: string) => team.some((member) => member.id === memberId);

  for (const [key, contact] of Object.entries(leads)) {
    const isTheirs = contact.verticalId === id && key.startsWith(`${id}_`);
    if (contact.id !== key || !isTheirs) return `.leads.${key}.id`;
    if (!services.some((service) => service.id === contact.serviceId)) {
      return `.leads.${key}.serviceId`;
    }
    if (!isOnTeam(contact.assigneeId)) return `.leads.${key}.assigneeId`;
    const { sequence: enrolled } = contact;
    const steps = sequences.find((item) => item.id === enrolled?.sequenceId)?.steps;
    if (enrolled && !steps?.[enrolled.stepIndex]) return `.leads.${key}.sequence`;
    if (!Object.hasOwn(events, key)) return `.events.${key}`;
  }
  const stray = Object.keys(events).find((leadId) => !isLead(leadId));
  if (stray) return `.events.${stray}`;
  for (const [i, visit] of appointments.entries()) {
    if (visit.leadId !== null && !isLead(visit.leadId)) return `.appointments.${i}.leadId`;
    if (!isOnTeam(visit.assigneeId)) return `.appointments.${i}.assigneeId`;
  }
  const homeless = quotes.findIndex((item) => !isLead(item.leadId));
  return homeless === -1 ? null : `.quotes.${homeless}.leadId`;
}

/** Null when `value` is a workspace the app can open, otherwise the path to what is wrong. */
export function problemWith(id: VerticalId, value: unknown): string | null {
  return workspaceShape(value) ?? brokenLink(id, value as Workspace);
}
