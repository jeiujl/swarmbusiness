/**
 * Plays one contact's story for a given "now" and writes down what the product
 * would have recorded: the lead, its history, its visits and its quote.
 */

import type {
  Appointment,
  Lead,
  NewTimelineEvent,
  Quote,
  Sequence,
  Service,
  StageKey,
  TextConsent,
  TimelineEvent,
} from "@/lib/types";
import { clamp, seededRandom } from "@/lib/utils";
import type { ContactSeed, Gap, Industry, Line, Moment, NextOn, Speaker } from "./author";
import {
  daysBefore,
  isOpen,
  nextFreeSlot,
  nextFollowUpTime,
  otherOption,
  sayDate,
  sayMonth,
  sayOffer,
  sayPick,
  saySlot,
  saySlotInFull,
  sayWeekday,
  timeOn,
  workdayFrom,
  type Booked,
} from "./calendar";
import { firstResponseSteps } from "./first-response";

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;

/** How long people take when the story does not say, in seconds. */
const PACE: Record<Speaker, readonly [number, number]> = {
  ai: [3, 8],
  them: [40, 190],
  person: [240, 900],
};
/** Follow-ups held back overnight must not land on top of each other in the morning. */
const BETWEEN_TOUCHES = 3 * HOUR;
/** A thread that moved this recently is one nobody at the business has opened yet. */
const JUST_NOW = 45 * MINUTE;
const LATEST_SHIFT_DAYS = 14;

export interface Context {
  industry: Industry;
  now: number;
  /** Visits already on the calendar, which this contact has to work around. */
  booked: readonly Booked[];
  /** Id of the other record for the same person. */
  duplicateOf?: string;
}

export interface Played {
  lead: Lead;
  events: TimelineEvent[];
  appointments: Appointment[];
  quote: Quote | null;
}

/**
 * A story that ends "yesterday 9:47 PM" plus two hours is still in the future
 * when the demo is opened at midnight. It then moves back whole days until it fits.
 */
export function playContact(seed: ContactSeed, id: string, context: Context): Played {
  for (let shift = 0; shift <= LATEST_SHIFT_DAYS; shift++) {
    const played = new Telling(seed, id, context, shift).tell();
    if (played.lead.lastActivityAt <= context.now) return played;
    if ("minutesAgo" in seed.arrived) break;
  }
  throw new Error(`${seed.name}: the thread runs past now. Start it earlier.`);
}

/** Sample events are numbered after their contact. Whatever happens in the app gets an id of its own. */
export function isSampleEvent(leadId: string, event: TimelineEvent): boolean {
  return event.id.startsWith(`${leadId}-`);
}

/** Stable number for a piece of text, so generated gaps are the same on every load. */
export function hash(text: string): number {
  let value = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    value = Math.imul(value ^ text.charCodeAt(i), 0x01000193);
  }
  return value >>> 0;
}

const UNIT_MS = { s: SECOND, m: MINUTE, h: HOUR };

function gapMs(gap: Gap): number {
  return Number(gap.slice(0, -1)) * UNIT_MS[gap.slice(-1) as "s" | "m" | "h"];
}

/** The one text the rules allow after somebody opts out. It may not sell anything. */
export const STOP_CONFIRMATION =
  "You won't get any more texts from {business}. Reply START if you change your mind.";

const AUTHOR = { ai: "ai", them: "customer", person: "human" } as const;

const isOutgoing = (event: NewTimelineEvent) =>
  "direction" in event && event.direction === "out";

const CONSENT_BY_ARRIVAL: Partial<Record<Line["do"], TextConsent>> = {
  missed: "called_us",
  voicemail: "called_us",
  answered: "called_us",
  form: "form_checkbox",
  text: "texted_us",
  email: "verbal",
};

class Telling {
  private readonly createdAt: number;
  private readonly random: () => number;
  private readonly service: Service;
  private readonly visits: { startAt: number; minutes: number }[];
  private readonly language: Lead["language"];
  /** People who never start a sentence with a capital do not write "Monday" either. */
  private readonly usesCapitals: boolean;
  private readonly events: NewTimelineEvent[] = [];
  private readonly appointments: Appointment[] = [];
  private clock: number;
  private stage: StageKey = "new";
  private lostReason: string | undefined;
  private consent: TextConsent;
  private firstResponse: { ms: number; by: "ai" | "human" } | null = null;
  private quote: Quote | null = null;
  private lastSpeaker: Speaker | null = null;
  private lastWriterWasPerson = false;
  /** What came in since anybody replied, and since a person did. */
  private unanswered = 0;
  private unseen = 0;
  private lastHeardAt = 0;
  private followUp: { sequence: Sequence; at: number; sent: number; lastAt: number } | null = null;
  private followUpStatus: "none" | "active" | "replied" | "finished" = "none";

  constructor(
    private readonly seed: ContactSeed,
    private readonly id: string,
    private readonly context: Context,
    private readonly shift: number,
  ) {
    const { industry } = context;
    const service = industry.config.services.find((item) => item.id === seed.service);
    if (!service) throw new Error(`${seed.name}: there is no service "${seed.service}".`);
    this.service = service;
    this.language = seed.language ?? "en";
    this.usesCapitals = seed.thread.some(
      (line) =>
        line.do === "text" && line.from === "them" && /(^|[.!?] )\p{Lu}/u.test(line.body),
    );
    this.random = seededRandom(hash(id));
    this.createdAt = this.resolve(seed.arrived);
    this.clock = this.createdAt;
    this.consent = seed.consent ?? CONSENT_BY_ARRIVAL[seed.thread[0].do] ?? "verbal";
    this.visits = this.placeVisits();
  }

  tell(): Played {
    const [arrival, ...rest] = this.seed.thread;
    this.play(arrival);
    if (this.kind === "lead") {
      const by = arrival.do === "answered" ? "human" : "ai";
      this.record({ kind: "stage", at: this.createdAt, from: null, to: "new", by });
    }
    rest.forEach((line) => this.play(line));
    this.finishFollowUp(this.context.now);
    return this.writeDown();
  }

  /* ---------------------------------------------------------------- */
  /* Time                                                              */
  /* ---------------------------------------------------------------- */

  private get kind() {
    return this.seed.kind ?? "lead";
  }

  private get schedule() {
    return this.context.industry.schedule;
  }

  private resolve(moment: Moment): number {
    const { now } = this.context;
    if ("minutesAgo" in moment) return now - moment.minutesAgo * MINUTE;
    if ("daysAgo" in moment) return timeOn(daysBefore(now, moment.daysAgo + this.shift), moment.time);
    const n = moment.workday < 0 ? moment.workday - this.shift : moment.workday;
    return timeOn(workdayFrom(this.schedule, now, n), moment.time);
  }

  private resolveVisit(when: Moment | NextOn): number {
    if (!("nextOn" in when)) return this.resolve(when);
    const { now } = this.context;
    let n = 2;
    while (!when.nextOn.includes(workdayFrom(this.schedule, now, n).getDay())) n++;
    return timeOn(workdayFrom(this.schedule, now, n), when.time);
  }

  private pass(gap: Gap | undefined, [low, high]: readonly [number, number]): void {
    this.clock += gap ? gapMs(gap) : Math.round((low + this.random() * (high - low)) * SECOND);
  }

  /** Past visits happened when the story says. Upcoming ones take the next start that person has free. */
  private placeVisits() {
    const { now, booked } = this.context;
    const taken = [...booked];
    return (this.seed.visits ?? []).map((visit) => {
      const minutes = visit.minutes ?? this.service.durationMin;
      const wanted = visit.when === "next opening" ? now + HOUR : this.resolveVisit(visit.when);
      const startAt =
        wanted > now
          ? nextFreeSlot(this.schedule, taken, { from: wanted, minutes, assigneeId: visit.with })
          : wanted;
      taken.push({ assigneeId: visit.with, startAt, durationMin: minutes, status: visit.outcome ?? "confirmed" });
      return { startAt, minutes };
    });
  }

  /* ---------------------------------------------------------------- */
  /* Lines                                                             */
  /* ---------------------------------------------------------------- */

  private play(line: Line): void {
    switch (line.do) {
      case "missed":
        this.record({
          kind: "call",
          at: this.clock,
          direction: "in",
          outcome: "missed",
          durationSec: line.rang,
        });
        return this.hear();

      case "voicemail":
        this.record({
          kind: "call",
          at: this.clock,
          direction: "in",
          outcome: "voicemail",
          durationSec: line.seconds,
          note: this.say(line.words),
        });
        return this.hear();

      case "answered":
        this.record({
          kind: "call",
          at: this.clock,
          direction: "in",
          outcome: "answered",
          durationSec: line.seconds,
          note: this.say(line.note),
        });
        this.clock += line.rang * SECOND;
        this.answer("person");
        this.clock += line.seconds * SECOND;
        return;

      case "form":
        this.record({
          kind: "form",
          at: this.clock,
          formName: line.name,
          fields: Object.entries(line.fields).map(([label, value]) => ({
            label,
            value: this.say(value),
          })),
        });
        return this.hear();

      case "hello": {
        const script = this.context.industry.config.scripts.ai;
        const isForm = this.seed.thread[0].do === "form";
        const forCaller = isOpen(this.schedule, this.createdAt) ? script.missedCall : script.afterHours;
        return this.write({
          do: "text",
          from: "ai",
          body: isForm ? script.webLead : forCaller,
          failed: line.failed,
        });
      }

      case "text":
      case "email":
        return this.write(line);

      case "callout":
        this.pass(line.after, [300, 1200]);
        this.record({
          kind: "call",
          at: this.clock,
          direction: "out",
          outcome: line.outcome,
          durationSec: line.seconds,
          note: this.say(line.note),
        });
        this.answer("person");
        this.clock += line.seconds * SECOND;
        return;

      case "stage":
        this.pass(undefined, line.by === "ai" ? [1, 2] : [30, 120]);
        this.moveTo(line.to, line.by);
        this.lostReason = line.reason;
        return;

      case "book":
        return this.book(line.visit, line.by);

      case "quote":
        return this.quoteAction(line.action);

      case "note": {
        this.pass(line.after, [60, 240]);
        const author = this.context.industry.config.team.find((member) => member.id === line.by);
        if (!author) throw new Error(`${this.seed.name}: nobody on the team is "${line.by}".`);
        this.record({
          kind: "note",
          at: this.clock,
          author: author.name,
          body: this.say(line.body),
        });
        return;
      }

      case "follow": {
        const sequence = this.context.industry.sequences.find((item) => item.id === line.sequence);
        if (!sequence) throw new Error(`${this.seed.name}: there is no sequence "${line.sequence}".`);
        this.followUp = { sequence, at: this.clock, sent: 0, lastAt: this.clock };
        this.followUpStatus = "active";
        return;
      }

      case "stop":
        this.write({ do: "text", from: "them", body: "STOP" });
        this.write({ do: "text", from: "ai", body: STOP_CONFIRMATION, after: "1s" });
        this.consent = "opted_out";
        this.record({ kind: "consent", at: this.clock, to: "opted_out", note: "Texted STOP" });
        return;

      case "at":
        this.clock = this.resolve(line.moment);
        return;
    }
  }

  private write(line: Extract<Line, { do: "text" | "email" }>): void {
    const isArrival = this.events.length === 0;
    const isFirstReply = line.from === "ai" && !this.events.some(isOutgoing);
    if (isFirstReply) {
      // Between 1.8 and 6 seconds after they reached out, most of them near 3.
      const quickest = this.createdAt + Math.round(1800 + 4200 * this.random() ** 1.6);
      this.clock = Math.max(this.clock, quickest);
    } else if (!isArrival) {
      this.pass(line.after, this.lastSpeaker === line.from ? [30, 75] : PACE[line.from]);
    }
    if (line.from === "them") {
      this.sendDueFollowUps(this.clock);
      if (this.followUpStatus === "active") this.followUpStatus = "replied";
    }
    this.record({
      kind: "message",
      at: this.clock,
      channel: line.do === "text" ? "sms" : "email",
      direction: line.from === "them" ? "in" : "out",
      author: AUTHOR[line.from],
      body: this.say(line.body),
      ...(line.do === "email" && { subject: this.say(line.subject) }),
      ...(line.attachments && { attachments: line.attachments }),
      ...(line.failed && { failedReason: line.failed }),
    });
    if (line.from === "them") this.hear();
    else if (!line.failed) this.answer(line.from);
  }

  /** Something came in from them. */
  private hear(): void {
    this.lastSpeaker = "them";
    this.lastHeardAt = this.clock;
    this.unanswered++;
    this.unseen++;
  }

  /** Somebody got back to them. The first time, that sets the response time. */
  private answer(from: "ai" | "person"): void {
    this.firstResponse ??= {
      ms: this.clock - this.createdAt,
      by: from === "ai" ? "ai" : "human",
    };
    this.lastSpeaker = from;
    this.lastWriterWasPerson = from === "person";
    this.unanswered = 0;
    if (from === "person") this.unseen = 0;
  }

  private moveTo(to: StageKey, by: "ai" | "human"): void {
    if (this.kind !== "lead" || this.stage === to) return;
    if (to === "won" || to === "lost") this.finishFollowUp(this.clock);
    this.record({ kind: "stage", at: this.clock, from: this.stage, to, by });
    this.stage = to;
  }

  private book(index: number, by: "ai" | "human"): void {
    const visit = this.seed.visits?.[index];
    if (!visit) throw new Error(`${this.seed.name}: books visit ${index}, which is not listed.`);
    this.pass(undefined, by === "ai" ? [1, 2] : [30, 120]);
    const appointment = this.appointment(index, by);
    this.appointments.push(appointment);
    this.record({
      kind: "booking",
      at: this.clock,
      appointmentId: appointment.id,
      label: `${visit.title}, ${saySlotInFull(appointment.startAt, appointment.durationMin, this.schedule)}`,
    });
    // A second visit for someone further along does not send them back.
    if (this.stage === "new" || this.stage === "qualified") this.moveTo("booked", by);
  }

  private appointment(index: number, bookedBy: "ai" | "human"): Appointment {
    const { address, city, company, name, visits = [] } = this.seed;
    const visit = visits[index];
    const { startAt, minutes } = this.visits[index];
    const isAhead = startAt > this.context.now && visit.outcome !== "cancelled";
    return {
      id: `${this.id}-visit${index + 1}`,
      leadId: this.id,
      title: visit.title,
      customer: company ?? name,
      assigneeId: visit.with,
      startAt,
      durationMin: minutes,
      location:
        visit.location ?? this.context.industry.premises ?? (address ? `${address}, ${city}` : city),
      status: isAhead ? (visit.held ? "held" : "confirmed") : (visit.outcome ?? "done"),
      bookedBy,
    };
  }

  private quoteAction(action: Exclude<Quote["status"], "draft">): void {
    const { quote } = this.seed;
    if (!quote) throw new Error(`${this.seed.name}: has no quote to be ${action}.`);
    this.pass(undefined, [20, 90]);
    this.quote ??= this.draftQuote(this.clock - 25 * MINUTE);
    this.quote.status = action;
    if (action === "sent") this.quote.sentAt = this.clock;
    if (action === "viewed") this.quote.viewedAt = this.clock;
    if (action === "accepted" || action === "declined") {
      this.quote.viewedAt ??= this.clock;
      this.quote.decidedAt = this.clock;
    }
    const document = this.context.industry.config.lexicon.quote;
    this.record({
      kind: "quote",
      at: this.clock,
      quoteId: this.quote.id,
      action,
      label: `${document.charAt(0).toUpperCase()}${document.slice(1)} ${quote.number} ${action}`,
    });
    if (action === "sent") {
      this.answer("person");
      this.moveTo("quoted", "human");
    }
    if (action === "accepted") this.moveTo("won", "human");
  }

  private draftQuote(createdAt: number): Quote {
    const quote = this.seed.quote!;
    return {
      id: `${this.id}-quote`,
      leadId: this.id,
      number: quote.number,
      status: "draft",
      items: quote.lines.map(([quantity, unit, unitPrice, description], index) => ({
        id: `${this.id}-item${index + 1}`,
        description,
        quantity,
        unit,
        unitPrice,
      })),
      terms: quote.terms,
      createdAt: Math.max(createdAt, this.createdAt),
      sentAt: null,
      viewedAt: null,
      decidedAt: null,
      validDays: quote.validDays,
    };
  }

  /* ---------------------------------------------------------------- */
  /* Follow-up sequences                                               */
  /* ---------------------------------------------------------------- */

  /** Sends every touch that came due before `until`. */
  private sendDueFollowUps(until: number): void {
    const run = this.followUp;
    if (!run || this.followUpStatus !== "active" || !run.sequence.active) return;
    while (run.sent < run.sequence.steps.length) {
      const step = run.sequence.steps[run.sent];
      const due = nextFollowUpTime(
        Math.max(run.at + step.offsetMin * MINUTE, run.sent > 0 ? run.lastAt + BETWEEN_TOUCHES : 0),
      );
      if (due >= until) return;
      const body = this.say(step.body, due);
      this.record(
        step.channel === "call_task"
          ? {
              kind: "call",
              at: due,
              direction: "out",
              outcome: "voicemail",
              durationSec: 18 + Math.round(this.random() * 14),
              note: "Follow-up call. No answer, left a voicemail.",
            }
          : {
              kind: "message",
              at: due,
              channel: step.channel,
              direction: "out",
              author: "ai",
              body,
              ...(step.subject ? { subject: this.say(step.subject, due) } : {}),
            },
      );
      this.unanswered = 0;
      this.lastWriterWasPerson = false;
      run.sent++;
      run.lastAt = due;
    }
  }

  /** They bought, said no, or heard everything we had to say. */
  private finishFollowUp(until: number): void {
    this.sendDueFollowUps(until);
    const run = this.followUp;
    if (!run || this.followUpStatus !== "active") return;
    const isOver = this.stage === "won" || this.stage === "lost";
    if (isOver || run.sent === run.sequence.steps.length) this.followUpStatus = "finished";
  }

  /* ---------------------------------------------------------------- */
  /* Words                                                             */
  /* ---------------------------------------------------------------- */

  /** Fills in the tokens that depend on the calendar, as they would be said at `when`. */
  private say(text: string, when = this.clock): string {
    return text.replace(
      /\{(offer|pick|when|slot|day|date|month)(:later|[+-]\d+)?\}/g,
      (match, token: string, detail: string | undefined, offset: number) => {
        if (token === "day" || token === "date" || token === "month") {
          return this.sayCalendarDay(token, Number(detail ?? 0));
        }
        const { language, schedule } = this;
        const next = this.appointments.length;
        const visit = this.visits[token === "slot" ? Math.max(0, next - 1) : next] ?? this.visits.at(-1);
        if (!visit) throw new Error(`${this.seed.name}: says ${match} but has no visit.`);
        const { startAt, minutes } = visit;
        if (token === "slot") return saySlotInFull(startAt, minutes, schedule, language);
        if (token === "pick") {
          const pick = sayPick(startAt, when, language);
          if (!this.usesCapitals) return pick.toLowerCase();
          return offset === 0 ? pick.charAt(0).toUpperCase() + pick.slice(1) : pick;
        }
        if (token === "when") return saySlot(startAt, when, schedule, language);
        const earlier = otherOption(schedule, startAt, minutes, -1);
        return detail === ":later" && earlier > when + HOUR
          ? sayOffer(earlier, startAt, when, schedule, language)
          : sayOffer(startAt, otherOption(schedule, startAt, minutes), when, schedule, language);
      },
    );
  }

  private sayCalendarDay(token: "day" | "date" | "month", offset: number): string {
    const { now } = this.context;
    if (token === "month") {
      const today = new Date(now);
      return sayMonth(new Date(today.getFullYear(), today.getMonth() + offset, 1), this.language);
    }
    const day = new Date(this.resolve({ workday: offset, time: "12:00" }));
    return token === "day" ? sayWeekday(day, this.language) : sayDate(day, this.language);
  }

  /* ---------------------------------------------------------------- */
  /* The result                                                        */
  /* ---------------------------------------------------------------- */

  private record(event: NewTimelineEvent): void {
    this.events.push(event);
  }

  private writeDown(): Played {
    const { seed, id, context } = this;
    const { config } = context.industry;
    if (seed.quote && !this.quote) this.quote = this.draftQuote(this.clock);
    const total = this.quote?.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
    const lastActivityAt = Math.max(...this.events.map((event) => event.at));

    const lead: Lead = {
      id,
      verticalId: config.id,
      kind: this.kind,
      name: seed.name,
      company: seed.company,
      phone: seed.phone,
      email: seed.email ?? "",
      textConsent: this.consent,
      language: this.language,
      city: seed.city,
      address: seed.address,
      serviceId: seed.service,
      need: this.say(seed.need),
      source: seed.via,
      stage: this.stage,
      value: Math.round(seed.value ?? total ?? 0),
      valueNote: seed.valueNote,
      urgency: seed.urgency,
      createdAt: this.createdAt,
      lastActivityAt,
      firstResponseMs: this.firstResponse?.ms ?? null,
      answeredBy: this.firstResponse?.by ?? null,
      afterHours: !isOpen(this.schedule, this.createdAt),
      aiPaused: this.lastWriterWasPerson,
      needsHuman: seed.needsHuman && this.say(seed.needsHuman, lastActivityAt),
      score: 0,
      summary: this.say(seed.summary, lastActivityAt),
      qualification: (seed.answers ?? []).map(([label, value, ok = true]) => ({
        label,
        value: this.say(value),
        ok,
      })),
      assigneeId: seed.assignee,
      tags: seed.tags ?? [],
      duplicateOf: context.duplicateOf,
      lostReason: this.lostReason,
      unread: seed.unread ?? this.unread(),
      sequence: this.enrollment(),
    };
    lead.score = scoreOf(lead);

    const steps =
      lead.answeredBy === "ai" ? firstResponseSteps(lead, seed.thread[0], context.industry) : [];
    const events = [...steps, ...this.events]
      .sort((a, b) => a.at - b.at)
      .map((event, index): TimelineEvent => ({ ...event, id: `${id}-${index + 1}` }));

    return { lead: withoutUndefined(lead), events, appointments: this.appointments, quote: this.quote };
  }

  private unread(): number {
    if (!this.firstResponse) return this.unanswered;
    const isForAPerson = this.seed.needsHuman || this.lastHeardAt > this.context.now - JUST_NOW;
    return isForAPerson ? this.unseen : 0;
  }

  private enrollment(): Lead["sequence"] {
    const run = this.followUp;
    if (!run || this.followUpStatus === "none") return undefined;
    return {
      sequenceId: run.sequence.id,
      stepIndex: Math.min(run.sent, run.sequence.steps.length - 1),
      status: this.followUpStatus,
      enrolledAt: run.at,
    };
  }
}

/** How promising a lead looks, from what it answered. The same rule for every contact. */
function scoreOf(lead: Lead): number {
  if (lead.kind === "other") return 0;
  if (lead.stage === "won") return 100;
  const urgency = { now: 22, this_week: 14, flexible: 4 }[lead.urgency];
  const answers = lead.qualification.reduce((sum, answer) => sum + (answer.ok ? 6 : -14), 0);
  const progress = { new: 0, qualified: 8, booked: 16, quoted: 14, lost: -30 }[lead.stage];
  const referral = lead.source === "referral" ? 6 : 0;
  return clamp(38 + urgency + clamp(answers, -30, 24) + progress + referral, 4, 97);
}

/** Leaves optional fields out instead of storing them as undefined, so saves and tests stay simple. */
function withoutUndefined<T extends object>(value: T): T {
  return Object.fromEntries(Object.entries(value).filter(([, field]) => field !== undefined)) as T;
}
