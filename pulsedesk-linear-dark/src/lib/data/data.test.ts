/**
 * The rules every sample workspace has to keep, checked for every industry at
 * awkward moments. Each test lists everything that breaks its rule, so after
 * adding contacts, run this file and read the list. The rules that also hold for
 * a workspace somebody worked in are in workspace-rules.ts.
 */

import { describe, expect, it } from "vitest";
import { tokensFor } from "@/lib/fill";
import { CONTACT_KINDS, STAGE_KEYS, type TimelineEvent } from "@/lib/types";
import { INDUSTRIES, VERTICAL_LIST, buildWorkspace } from ".";
import { isHoliday, isOpen } from "./calendar";
import { type Report, type Scene, WORKSPACE_RULES, broken, eachContact } from "./workspace-rules";

// A zone with daylight saving, whatever the machine is set to.
process.env.TZ = "America/Chicago";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const MOMENTS: [name: string, at: Date][] = [
  ["Monday 8 AM", new Date(2027, 0, 11, 8, 0)],
  ["Tuesday 10 AM", new Date(2027, 8, 21, 10, 0)],
  ["Friday 5 PM", new Date(2027, 3, 16, 17, 0)],
  ["a Saturday afternoon", new Date(2027, 6, 17, 14, 30)],
  ["a Sunday night", new Date(2027, 9, 24, 23, 50)],
  ["New Year's Day", new Date(2027, 0, 1, 10, 0)],
  ["the night the clocks go forward", new Date(2027, 2, 14, 3, 5)],
  ["the Monday after", new Date(2027, 2, 15, 9, 0)],
  ["the night the clocks go back", new Date(2027, 10, 7, 1, 30)],
  ["the Monday after that", new Date(2027, 10, 8, 9, 0)],
  ["just past midnight", new Date(2027, 5, 9, 0, 4)],
  ["the day after Thanksgiving", new Date(2027, 10, 26, 11, 0)],
  ["Christmas morning", new Date(2026, 11, 25, 8, 15)],
  ["the last minute of a year", new Date(2027, 11, 31, 23, 59)],
  ["February 29", new Date(2028, 1, 29, 12, 0)],
  ...Array.from({ length: 12 }, (_, month): [string, Date] => [
    `the 12th of month ${month + 1}`,
    new Date(2027, month, 12, 11, 20),
  ]),
];

const SCENES: { name: string; scene: Scene }[] = VERTICAL_LIST.flatMap((vertical) =>
  MOMENTS.map(([name, at]) => ({
    name: `${vertical.id}, ${name}`,
    scene: {
      vertical,
      industry: INDUSTRIES[vertical.id],
      now: at.getTime(),
      workspace: buildWorkspace(vertical.id, at.getTime()),
    },
  })),
);

/** Runs a check in every scene and fails with one line per distinct problem. */
function everywhere(check: (scene: Scene, report: Report) => void) {
  expect(broken(SCENES, check)).toEqual([]);
}

/** The same, once per contact. */
function everyContact(check: Parameters<typeof eachContact>[0]) {
  everywhere(eachContact(check));
}

type Message = Extract<TimelineEvent, { kind: "message" }>;
const messages = (events: TimelineEvent[]) =>
  events.filter((event): event is Message => event.kind === "message");

describe("time", () => {
  it("runs in a zone with daylight saving", () => {
    const offset = (month: number) => new Date(2027, month, 1).getTimezoneOffset();
    expect(offset(0)).not.toBe(offset(6));
  });

  it("always has contacts from the last few minutes, whose words fit any time of day", () => {
    everywhere(({ vertical, workspace, now }, report) => {
      const fresh = Object.values(workspace.leads).filter((lead) => now - lead.createdAt < 2 * HOUR);
      if (fresh.length < 3) report(`${vertical.id} has only ${fresh.length} contacts from the last two hours`);
      for (const lead of fresh) {
        for (const { author, body } of messages(workspace.events[lead.id])) {
          if (author === "customer" && /tonight|this (morning|afternoon|evening)|noon|just woke|buen(o|a)s/i.test(body)) {
            report(`${lead.id} mentions the time of day: "${body}"`);
          }
        }
      }
    });
  });

  it("has people at the business work in opening hours", () => {
    everyContact((lead, events, { industry }, report) => {
      const isOnCall = lead.urgency === "now";
      for (const event of events) {
        const isPerson =
          (event.kind === "message" && event.author === "human") ||
          (event.kind === "call" && event.direction === "out") ||
          event.kind === "note" ||
          (event.kind === "quote" && event.action === "sent") ||
          (event.kind === "stage" && event.by === "human" && event.to !== "won" && event.to !== "lost");
        const isFollowUpCall = event.kind === "call" && event.note?.startsWith("Follow-up call");
        if (isPerson && !isOnCall && !isFollowUpCall && !isOpen(industry.schedule, event.at)) {
          report(`a person's ${event.kind} at ${new Date(event.at).toString().slice(0, 21)}`);
        }
      }
    });
  });
});

describe("structure", () => {
  for (const [name, rule] of Object.entries(WORKSPACE_RULES)) {
    it(name, () => everywhere(rule));
  }

  it("has work coming up on most days", () => {
    everywhere(({ vertical, workspace, now }, report) => {
      const ahead = workspace.appointments.filter((visit) => visit.startAt > now);
      if (ahead.length < 8) report(`${vertical.id} has only ${ahead.length} visits ahead`);
    });
  });

  it("has enough of everything in every month", () => {
    everywhere(({ vertical, workspace }, report) => {
      const contacts = Object.values(workspace.leads);
      const leads = contacts.filter((lead) => lead.kind === "lead");
      if (contacts.length < 16) report(`${vertical.id} has ${contacts.length} contacts`);
      if (leads.length < 12) report(`${vertical.id} has ${leads.length} leads`);
      for (const stage of STAGE_KEYS) {
        if (workspace.board[stage].length === 0) report(`${vertical.id} has nobody in ${stage}`);
      }
      for (const kind of CONTACT_KINDS) {
        if (!contacts.some((lead) => lead.kind === kind)) report(`${vertical.id} has no ${kind}`);
      }
      if (!leads.some((lead) => lead.firstResponseMs === null)) report(`${vertical.id} has nobody waiting for a first answer`);
      if (!leads.some((lead) => lead.needsHuman && lead.firstResponseMs !== null)) report(`${vertical.id} has no lead waiting for a person`);
      if (!leads.some((lead) => lead.textConsent === "opted_out")) report(`${vertical.id} has nobody who texted STOP`);
      if (!leads.some((lead) => lead.duplicateOf)) report(`${vertical.id} has no duplicate`);
      if (!workspace.appointments.some((visit) => visit.status === "no_show")) report(`${vertical.id} has no no-show`);
    });
  });
});

describe("each contact", () => {
  it("has a made-up phone number and a masked email", () => {
    everyContact((lead, _, __, report) => {
      if (!/^\(\d{3}\) 555-01\d\d$/.test(lead.phone)) report(`phone ${lead.phone}`);
      if (lead.email && !lead.email.includes("•")) report(`email ${lead.email}`);
    });
    for (const { business } of VERTICAL_LIST) expect(business.phone).toMatch(/^\(\d{3}\) 555-01\d\d$/);
  });

  it("shares a number with nobody but its own duplicate", () => {
    everywhere(({ workspace }, report) => {
      const byPhone = Map.groupBy(Object.values(workspace.leads), (lead) => lead.phone);
      for (const [phone, leads] of byPhone) {
        const originals = leads.filter((lead) => !lead.duplicateOf);
        if (originals.length > 1) report(`${phone} belongs to ${originals.map((lead) => lead.id).join(" and ")}`);
      }
    });
  });

  it("tells one story: stage, answers, visits and quote agree", () => {
    everyContact((lead, events, { workspace }, report) => {
      const moves = events.filter((event) => event.kind === "stage");
      if (lead.kind === "lead") {
        if (moves[0]?.from !== null) report("never arrived on the board");
        moves.slice(1).forEach((move, i) => {
          if (move.from !== moves[i].to) report(`jumps from ${moves[i].to} to ${move.to}`);
        });
        if (moves.at(-1)?.to !== lead.stage) report("stage does not match its history");
      } else if (moves.length > 0) report("is not a lead but moves on the board");
      if ((lead.stage === "lost") !== (lead.lostReason !== undefined)) report("lost without a reason, or the reverse");

      const visits = workspace.appointments.filter((visit) => visit.leadId === lead.id);
      if (lead.stage === "booked" && !visits.some((visit) => visit.status !== "cancelled")) report("is booked without a visit");
      const quote = workspace.quotes.find((item) => item.leadId === lead.id);
      if (lead.stage === "quoted" && !quote?.sentAt) report("is quoted without a quote");
      if (quote) {
        const total = quote.items.reduce((sum, item) => sum + item.quantity * item.unitPrice, 0);
        if (lead.verticalId === "injury-law") {
          if (total !== 0) report("a fee agreement has a dollar figure on it");
        } else if (Math.abs(total - lead.value) > 1) report(`quote adds up to ${total}, the card says ${lead.value}`);
        const dates = [quote.createdAt, quote.sentAt, quote.viewedAt, quote.decidedAt].filter((date) => date !== null);
        if (dates.some((date, i) => i > 0 && date < dates[i - 1])) report("quote dates are out of order");
        if (quote.status === "accepted" && lead.stage !== "won") report("accepted the quote and is not won");
      }
      if (lead.score < 0 || lead.score > 100) report(`score ${lead.score}`);
      if (lead.summary.length > 260) report(`summary is ${lead.summary.length} characters`);
      if (lead.need.length > 70) report(`need is ${lead.need.length} characters`);
    });
  });

  it("was answered in 1.8 to 6 seconds, with the steps to replay it", () => {
    everyContact((lead, events, _, report) => {
      const steps = events.filter((event) => event.kind === "ai_step");
      const reply = events.find((event) => "direction" in event && event.direction === "out" && !("failedReason" in event));
      if (lead.firstResponseMs === null) {
        if (reply) report("got a reply but counts as unanswered");
        if (steps.length > 0) report("has replay steps without an answer");
        return;
      }
      if (lead.answeredBy !== "ai") return;
      if (lead.firstResponseMs < 1800 || lead.firstResponseMs > 6000) report(`answered in ${lead.firstResponseMs} ms`);
      if (steps.length < 5) report(`has ${steps.length} replay steps`);
      if (steps.at(-1)?.atMs !== lead.firstResponseMs) report("replay does not end when the text went out");
      if (reply?.at !== lead.createdAt + lead.firstResponseMs) report("first text is not at the first response time");
    });
  });

  it("answers in times that vary", () => {
    for (const vertical of VERTICAL_LIST) {
      const { leads } = buildWorkspace(vertical.id, MOMENTS[1][1].getTime());
      const times = Object.values(leads).flatMap((lead) => (lead.answeredBy === "ai" ? [lead.firstResponseMs ?? 0] : []));
      expect(Math.max(...times) - Math.min(...times), vertical.id).toBeGreaterThan(2000);
    }
  });
});

describe("what the AI writes", () => {
  it("says who it is, for whom, and how to stop, in the first text", () => {
    everyContact((lead, events, _, report) => {
      const first = messages(events).find((message) => message.author === "ai" && message.channel === "sms");
      if (!first || first.failedReason) return;
      const isSpanish = lead.language === "es" && /asistente de IA/.test(first.body);
      if (!isSpanish && !/AI assistant/.test(first.body)) report(`does not say it is an AI assistant: "${first.body}"`);
      if (!/\{business\}/.test(first.body)) report(`does not name the business: "${first.body}"`);
      if (!/STOP/.test(first.body)) report(`does not say how to stop: "${first.body}"`);
      if (lead.verticalId === "injury-law" && !/not a lawyer|no soy abogad/i.test(first.body)) {
        report(`does not say it is not a lawyer: "${first.body}"`);
      }
    });
  });

  it("asks one thing at a time and keeps it short", () => {
    everyContact((_, events, __, report) => {
      for (const { author, body, channel } of messages(events)) {
        if (author === "customer" || channel === "email") continue;
        if (author === "ai" && (body.match(/\?/g)?.length ?? 0) > 1) report(`two questions in one text: "${body}"`);
        if (body.length > 300) report(`${body.length} characters: "${body}"`);
      }
    });
  });

  it("sends nothing to anyone who opted out", () => {
    everyContact((lead, events, _, report) => {
      const stoppedAt = events.find((event) => event.kind === "consent" && event.to === "opted_out")?.at;
      const texts = messages(events).filter(({ channel, direction }) => channel === "sms" && direction === "out");
      if (stoppedAt !== undefined && texts.some((text) => text.at > stoppedAt)) report("was texted after STOP");
      if (lead.textConsent === "opted_out" && stoppedAt === undefined && texts.length > 0) report("had opted out before and was texted");
    });
  });

  it("holds follow-ups to weekdays from 10 to 6", () => {
    everyContact((lead, events, { workspace }, report) => {
      const sequence = workspace.sequences.find(({ id }) => id === lead.sequence?.sequenceId);
      const bodies = new Set(sequence?.steps.map((step) => step.body));
      for (const { body, at } of messages(events)) {
        if (!bodies.has(body)) continue;
        const day = new Date(at);
        const isAllowed = day.getDay() > 0 && day.getDay() < 6 && day.getHours() >= 10 && day.getHours() < 18 && !isHoliday(day);
        if (!isAllowed) report(`follow-up at ${day.toString().slice(0, 21)}`);
      }
    });
  });
});

describe("copy", () => {
  const BANNED =
    /seamless(?! gutter)|supercharge|unlock|empower|leverage|revolutioni[sz]e|game-chang|effortless|next-level|cutting-edge|robust|elevate|today's fast-paced|automated assistant|virtual assistant|—|!{2,}/i;

  /** Every string in a value, with the path to it. */
  function* strings(value: unknown, path = ""): Generator<[path: string, text: string]> {
    if (typeof value === "string") yield [path, value];
    else if (value && typeof value === "object") {
      for (const [key, child] of Object.entries(value)) yield* strings(child, `${path}.${key}`);
    }
  }

  it("uses only tokens that can be filled in", () => {
    const prospect = { business: "", contact: "", city: "", callerName: "", callerCompany: "" };
    everywhere(({ vertical, workspace }, report) => {
      const lead = Object.values(workspace.leads)[0];
      const known = new Set(Object.keys(tokensFor(vertical, prospect, lead, "Thursday at 9:00")));
      for (const [path, text] of [...strings(vertical, vertical.id), ...strings(workspace, vertical.id)]) {
        for (const [token] of text.matchAll(/\{[^}]*\}?/g)) {
          if (!known.has(token.slice(1, -1))) report(`${path} has ${token}`);
        }
        if (/undefined|NaN|\[object/.test(text)) report(`${path} is broken: "${text}"`);
      }
    });
  });

  it("stays in plain words", () => {
    everywhere(({ vertical, workspace }, report) => {
      const said = Object.values(workspace.events)
        .flat()
        .filter((event) => event.kind !== "message" || event.author !== "customer");
      for (const [path, text] of [...strings(vertical, vertical.id), ...strings(said, vertical.id)]) {
        const match = text.match(BANNED);
        if (match) report(`${path.replace(/\.\d+/g, "")} says "${match[0]}": "${text}"`);
      }
    });
  });
});

it("builds quickly", () => {
  const now = MOMENTS[1][1].getTime();
  for (const { id } of VERTICAL_LIST) {
    const start = performance.now();
    for (let i = 0; i < 10; i++) buildWorkspace(id, now);
    expect((performance.now() - start) / 10, id).toBeLessThan(15);
  }
});

it("builds the same workspace twice for the same moment", () => {
  const now = MOMENTS[1][1].getTime();
  for (const { id } of VERTICAL_LIST) expect(buildWorkspace(id, now)).toEqual(buildWorkspace(id, now));
});
