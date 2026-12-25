/** Works out what happens in a run, before any of it is put into words: who wrote, what gets asked, who takes it. */

import { INDUSTRIES } from "@/lib/data";
import type { Industry } from "@/lib/data/author";
import { type Schedule, saySlot } from "@/lib/data/calendar";
import { applyProspect, fill } from "@/lib/fill";
import { understand } from "@/lib/sim/parse";
import { type Openings, findOpenings } from "@/lib/sim/slots";
import { TRADES } from "@/lib/sim/trades";
import type { SimKind } from "@/lib/sim/types";
import { FRONT_DESK } from "@/lib/sim/understand/everyone";
import { type Language, detectLanguage } from "@/lib/sim/understand/language";
import {
  type Detail,
  type Fact,
  type Facts,
  type Topic,
  type Trade,
  type Understanding,
  type Visit,
  say,
} from "@/lib/sim/understand/types";
import type { BusinessProfile, Prospect, TeamMember, VerticalId, Workspace } from "@/lib/types";
import { type Customer, UNKNOWN_CALLER, nextCustomer } from "./customer";

export interface SceneInput {
  verticalId: VerticalId;
  kind: SimKind;
  /** What the customer writes. {name} stands for whoever it turns out to be. */
  text: string;
  name?: string;
  workspace: Pick<Workspace, "leads" | "appointments">;
  prospect: Prospect;
  /** Epoch ms. */
  now: number;
}

/** Something the message left open, asked before a time is offered. */
export type Question = Detail & Required<Pick<Detail, "ask" | "answer">>;

export interface Booking {
  visit: Visit;
  openings: Openings;
  startAt: number;
}

export interface Scene {
  verticalId: VerticalId;
  kind: SimKind;
  now: number;
  industry: Industry;
  trade: Trade;
  /** With the prospect's name and city, once those have been entered. */
  business: BusinessProfile;
  words: string;
  understanding: Understanding;
  /** What it is about. Not always `understanding.topic`: a full calendar turns a booking into a call back. */
  topic: Topic;
  customer: Customer;
  questions: readonly Question[];
  /** Read from the message, or answered. By key of the trade's details. */
  facts: Facts;
  /** Only when something gets booked. */
  booking?: Booking;
  /** Who goes there, or who takes over. Nobody when the answer is no. */
  person?: TeamMember;
}

const HOUR = 3_600_000;

const FULLY_BOOKED: Pick<Topic, "id" | "outcome" | "reason" | "person" | "reply"> = {
  id: "fully-booked",
  outcome: "handoff",
  reason: "Nothing is open for three weeks, so a person has to find them a time.",
  person: FRONT_DESK,
  reply: say(
    "We're full for the next three weeks, so I don't want to promise you a time. {who} will call you {when} and find one.",
    "Estamos llenos las próximas tres semanas y no le quiero prometer una hora. {who} le llamará {when} para buscarle una.",
  ),
};

const TOO_LONG_TO_WAIT = say(
  "The first open time is {opens}, and that's too long to wait for this. {who} is on call and is ringing you now from {phone}. After-hours visits cost more, and you'll hear the price first.",
  "La primera hora libre es {opens}, y es mucho esperar para esto. {who} está de guardia y le llama ahora desde el {phone}. Fuera de horario cuesta más, y le dirá el precio antes.",
);

/** A long weekend with no heat: the calendar can't help in time, so whoever is on call has to. */
function callNow(topic: Topic, visit: Visit, opens: number, now: number, schedule: Schedule): Topic {
  const inWords = (language: Language) =>
    fill(TOO_LONG_TO_WAIT[language], { opens: saySlot(opens, now, schedule, language) });
  return {
    ...topic,
    id: "on-call",
    outcome: "handoff",
    pages: true,
    reason: "The first open time is too far off for this, so the person on call rings them now.",
    person: visit.who,
    reply: say(inWords("en"), inWords("es")),
  };
}

/** Kept with the lead under their own labels. Everything else read from a message is a detail. */
const FILED_ELSEWHERE = new Set(["need", "urgency", "place", "name", "language"]);

function questionsFor(trade: Trade, topic: Topic, known: Facts): [key: string, Question][] {
  const open = (topic.asks ?? []).flatMap((key): [string, Question][] => {
    const { ask, answer, ...detail } = trade.details[key];
    return known.has(key) || !ask || !answer ? [] : [[key, { ...detail, ask, answer }]];
  });
  return open.slice(0, trade.questions ?? 1);
}

/** Soon for most people. Somebody in no hurry takes the later one, unless they named a time. */
function choose({ slots }: Openings, { urgency, wish }: Understanding): number {
  const [first, second = first] = slots;
  return urgency === "flexible" && !wish ? second : first;
}

export function setScene(input: SceneInput): Scene {
  const { verticalId, kind, text, workspace, now } = input;
  const industry = INDUSTRIES[verticalId];
  const { config, schedule } = industry;
  const trade = TRADES[verticalId];
  const business = applyProspect(config.business, input.prospect);

  const invented = nextCustomer(
    verticalId,
    detectLanguage(text),
    business,
    Object.values(workspace.leads),
  );
  const words = text.replace("{name}", input.name ?? invented.name);
  const understanding = understand(words, verticalId, business.city);

  let { topic } = understanding;
  const read = understanding.facts.filter(({ key }) => !FILED_ELSEWHERE.has(key));
  const known: Facts = new Map(read.map((fact) => [fact.key, fact]));
  const questions = topic.outcome === "booked" ? questionsFor(trade, topic, known) : [];
  const facts: Facts = new Map([
    ...known,
    ...questions.map(([key, { label, answer }]): [string, Fact] => [
      key,
      { key, label, value: answer.noted, ok: answer.ok ?? true, spans: [] },
    ]),
  ]);

  let booking: Booking | undefined;
  if (topic.outcome === "booked") {
    const key = typeof topic.visit === "function" ? topic.visit(facts) : topic.visit;
    const visit =
      trade.visits[`${key}-${understanding.language}`] ?? trade.visits[key ?? ""];
    const openings = findOpenings({
      schedule,
      team: config.team,
      booked: workspace.appointments,
      visit,
      urgency: understanding.urgency,
      wish: understanding.wish,
      now,
    });
    if (!openings) {
      topic = { ...topic, ...FULLY_BOOKED };
    } else if (topic.canWait && openings.slots[0] - now > topic.canWait * HOUR) {
      topic = callNow(topic, visit, openings.slots[0], now, schedule);
    } else {
      booking = { visit, openings, startAt: choose(openings, understanding) };
    }
  }

  const { outcome, person: role } = topic;
  const takesOver = config.team.find((member) => role?.test(member.role)) ?? config.team[0];
  const member = booking?.openings.person ?? (outcome === "handoff" ? takesOver : undefined);
  const isOwner = member?.name === config.business.ownerName;

  /* A form has a name on it, and nobody gets a visit without giving one. */
  const givesName = kind === "web_lead" || outcome === "booked";
  const name = input.name ?? understanding.name ?? (givesName ? invented.name : UNKNOWN_CALLER);

  return {
    verticalId,
    kind,
    now,
    industry,
    trade,
    business,
    words,
    understanding,
    topic,
    customer: { ...invented, name, street: understanding.road ?? invented.street },
    questions: booking ? questions.map(([, question]) => question) : [],
    facts: booking ? facts : known,
    booking,
    person: member && { ...member, name: isOwner ? business.ownerName : member.name },
  };
}
