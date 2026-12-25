/** Turns a finished run into what the business keeps: the contact, its history and the visit. */

import { type Industry, missedCall, webForm } from "@/lib/data/author";
import { isOpen, sayPick, saySlotInFull } from "@/lib/data/calendar";
import { firstResponseSteps } from "@/lib/data/first-response";
import { firstName } from "@/lib/format";
import { nextOpening } from "@/lib/sim/slots";
import { FRONT_DESK } from "@/lib/sim/understand/everyone";
import type { Worth } from "@/lib/sim/understand/types";
import type { LeadBundle } from "@/lib/store/pulse";
import type { Lead, LeadSource, NewTimelineEvent, StageKey, TextConsent } from "@/lib/types";
import { clamp } from "@/lib/utils";
import { type RunPlan, endOf } from "./plan";
import type { Scene } from "./scene";

interface Form {
  name: string;
  fields: Record<string, string>;
}

const LONGEST_NEED = 70;

const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Somebody may type "{business}". It is their text, so nothing may be filled in there. */
const asTyped = (text: string) => text.replaceAll("{", "{\u200b");

const isOptOut = ({ topic }: Scene) => topic.id === "opt-out";

/** "No heat, 61° inside" */
function sayNeed({ topic, facts, trade }: Scene): string {
  let need = topic.need;
  for (const [key, { value }] of facts) {
    const extra = trade.details[key]?.inShort?.(value);
    if (extra && need.length + extra.length + 2 <= LONGEST_NEED) need = `${need}, ${extra}`;
  }
  return need;
}

function worthOf(scene: Scene): Worth {
  const { topic, facts } = scene;
  if ((topic.kind ?? "lead") !== "lead") return { value: 0 };
  if (topic.outcome === "declined") return { value: 0, note: "Turned down" };
  const worth = typeof topic.worth === "function" ? topic.worth(facts) : topic.worth;
  return worth ?? { value: 0, note: "Not known yet" };
}

function serviceOf({ topic, industry }: Scene): string {
  const { services } = industry.config;
  const wanted = services.find(({ id, name }) => topic.service?.test(`${id} ${name}`));
  return (wanted ?? services.find(({ popular }) => popular) ?? services[0]).id;
}

/** Why somebody has to look at it, and what the customer was just told about it. */
function sayWhoIsNeeded({ topic, person, industry: { schedule }, now }: Scene): string {
  const does = topic.pages || /\bcall/.test(topic.reply?.en ?? "") ? "calls" : "answers";
  const when = topic.pages
    ? "now"
    : isOpen(schedule, now)
      ? "shortly"
      : `when we open ${sayPick(nextOpening(schedule, now), now)}`;
  return `${topic.need}. ${firstName(person?.name ?? "")} ${does} ${when}.`;
}

/** For whoever picks this up: what they want, and what happens next. */
function summarize(scene: Scene, need: string): string {
  const { understanding, topic, booking, person, industry } = scene;
  const wrote = understanding.language === "es" ? "Writes in Spanish. " : "";
  if (!booking) return `${wrote}${need}. ${topic.reason}`;
  const { visit, startAt } = booking;
  const slot = saySlotInFull(startAt, visit.minutes, industry.schedule);
  const booked = `${capital(industry.config.lexicon.booking)} booked with ${firstName(person?.name ?? "")}`;
  return `${wrote}${need}. ${booked}, ${slot}.`;
}

/** The sample leads are scored the same way: how soon, how well it fits, how far it got. */
function scoreOf({ kind, urgency, qualification, stage }: Omit<Lead, "score">): number {
  if (kind === "other") return 0;
  const soon = { now: 22, this_week: 14, flexible: 4 }[urgency];
  const fit = qualification.reduce((sum, { ok }) => sum + (ok ? 6 : -14), 0);
  const progress = stage === "booked" ? 16 : stage === "lost" ? -30 : 0;
  return clamp(38 + soon + clamp(fit, -30, 24) + progress, 4, 97);
}

const STAGE_AFTER: Record<Scene["topic"]["outcome"], StageKey> = {
  booked: "booked",
  handoff: "new",
  declined: "lost",
};

function contact(plan: RunPlan, id: string): Lead {
  const { scene, kind, transcript, firstTextMs } = plan;
  const { verticalId, now, industry, business, understanding, topic, customer, facts, booking } = scene;
  const { config, schedule, premises } = industry;
  const contactKind = topic.kind ?? "lead";
  const stage = contactKind === "lead" ? STAGE_AFTER[topic.outcome] : "new";
  const need = sayNeed(scene);
  const { value, note } = worthOf(scene);
  const [source, consent]: [LeadSource, TextConsent] =
    kind === "missed_call" ? ["missed_call", "called_us"] : ["web_form", "form_checkbox"];
  const city = understanding.city ?? business.city;
  const space = verticalId === "cleaning" ? facts.get("space")?.value.split(",")[0] : undefined;
  const frontDesk = config.team.find(({ role }) => FRONT_DESK.test(role)) ?? config.team[0];
  const theirTexts = transcript.filter(({ from }) => from === "customer").length;

  const lead: Omit<Lead, "score"> = {
    id,
    verticalId,
    kind: contactKind,
    name: customer.name,
    ...(space && { company: `${space}, ${city}` }),
    phone: customer.phone,
    email: "",
    textConsent: isOptOut(scene) ? "opted_out" : consent,
    language: understanding.language,
    city,
    ...(booking && !premises && { address: customer.street }),
    serviceId: serviceOf(scene),
    need,
    source,
    stage,
    value,
    ...(note && { valueNote: note }),
    urgency: understanding.urgency,
    createdAt: now,
    lastActivityAt: now,
    firstResponseMs: firstTextMs,
    answeredBy: "ai",
    afterHours: !isOpen(schedule, now),
    aiPaused: false,
    ...(topic.outcome === "handoff" && { needsHuman: sayWhoIsNeeded(scene) }),
    summary: summarize(scene, need),
    qualification: [...facts.values()].map(({ label, value, ok }) => ({ label, value, ok })),
    assigneeId: scene.person?.id ?? frontDesk.id,
    tags: topic.tag ? [topic.tag] : [],
    ...(stage === "lost" && { lostReason: topic.need }),
    /* The form is one of their texts already. A call has to be counted on top. */
    unread: theirTexts + (kind === "missed_call" ? 1 : 0),
    simulated: true,
  };
  return { ...lead, score: scoreOf(lead) };
}

/** Played back on the contact. The first text to somebody with a form is written from that form. */
function replay({ kind, rang, transcript }: RunPlan, lead: Lead, form: Form, industry: Industry) {
  if (kind === "missed_call") return firstResponseSteps(lead, missedCall(rang), industry);
  const isAsking = transcript.find(({ from }) => from === "ai")?.body.includes("?");
  const wrote = `From what the form says, ${isAsking ? "with one question" : "nothing left to ask"}`;
  return firstResponseSteps(lead, webForm(form.name, form.fields), industry).map((step) =>
    step.kind === "ai_step" && step.label === "Wrote the first text" && lead.language === "en"
      ? { ...step, detail: wrote }
      : step,
  );
}

function history(plan: RunPlan, lead: Lead, bookingLabel: string | undefined): NewTimelineEvent[] {
  const { scene, kind, rang, transcript, totalMs } = plan;
  const { now, industry, words } = scene;
  const end = (key: Parameters<typeof endOf>[1]) => now + endOf(plan, key);
  const move = (at: number, from: StageKey | null, to: StageKey): NewTimelineEvent[] =>
    lead.kind === "lead" ? [{ kind: "stage", at, from, to, by: "ai" }] : [];

  const isForm = kind === "web_lead";
  /* The same labels as on this trade's own form. */
  const question = lead.verticalId === "injury-law" ? "What happened?" : "Message";
  const form: Form = {
    name: "Website form",
    fields: { Name: lead.name, Phone: lead.phone, [question]: asTyped(words) },
  };

  const events: NewTimelineEvent[] = [
    isForm
      ? {
          kind: "form",
          at: now,
          formName: form.name,
          fields: Object.entries(form.fields).map(([label, value]) => ({ label, value })),
        }
      : { kind: "call", at: now, direction: "in", outcome: "missed", durationSec: rang },
    ...move(now, null, "new"),
    ...replay(plan, lead, form, industry),
    ...transcript.slice(isForm ? 1 : 0).map(({ from, body, atMs }): NewTimelineEvent => {
      const isTheirs = from === "customer";
      return {
        kind: "message",
        at: now + atMs,
        channel: "sms",
        direction: isTheirs ? "in" : "out",
        author: from,
        body: isTheirs ? asTyped(body) : body,
      };
    }),
  ];
  if (bookingLabel) {
    events.push(
      ...move(end("qualify"), "new", "qualified"),
      /* The store gives the visit its id, and puts it here. */
      { kind: "booking", at: end("book"), appointmentId: "", label: bookingLabel },
      ...move(end("book"), "qualified", "booked"),
    );
  }
  if (isOptOut(scene)) {
    events.push({ kind: "consent", at: now + totalMs, to: "opted_out", note: "Asked us to stop texting" });
  }
  if (lead.stage === "lost") events.push(...move(now + totalMs, "new", "lost"));
  return events.sort((a, b) => a.at - b.at);
}

/** One lead, complete. `id` starts with the industry: "roofing_sim_4f1c". */
export function leadBundle(plan: RunPlan, id: string): LeadBundle {
  const { booking, person, industry } = plan.scene;
  const visit = booking?.visit;
  const slot = booking && saySlotInFull(booking.startAt, booking.visit.minutes, industry.schedule);
  const arrived = contact(plan, id);
  const events = history(plan, arrived, visit && `${visit.title}, ${slot}`);
  const lead = { ...arrived, lastActivityAt: events.at(-1)?.at ?? arrived.createdAt };
  if (!booking || !person) return { lead, events };

  const { startAt } = booking;
  return {
    lead,
    events,
    appointment: {
      title: booking.visit.title,
      customer: lead.company ?? lead.name,
      assigneeId: person.id,
      startAt,
      durationMin: booking.visit.minutes,
      location: industry.premises ?? `${lead.address}, ${lead.city}`,
      status: "confirmed",
      bookedBy: "ai",
    },
  };
}
