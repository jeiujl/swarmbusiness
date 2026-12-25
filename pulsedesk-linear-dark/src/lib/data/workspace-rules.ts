/**
 * What has to be true of any workspace, whether it is fresh sample data or came back
 * from a save. Each rule reports everything that breaks it. Only tests use these.
 */

import { STAGE_KEYS, type Lead, type TimelineEvent, type VerticalConfig, type Workspace } from "@/lib/types";
import type { Industry } from "./author";
import { isFree, isHoliday, isOpen, isWorkday, startsOn } from "./calendar";

export interface Scene {
  vertical: VerticalConfig;
  industry: Industry;
  now: number;
  workspace: Workspace;
}

export type Report = (problem: string) => void;
type Rule = (scene: Scene, report: Report) => void;

/** Turns a check of one contact into a rule for all of them. */
export function eachContact(
  check: (lead: Lead, events: TimelineEvent[], scene: Scene, report: Report) => void,
): Rule {
  return (scene, report) => {
    for (const lead of Object.values(scene.workspace.leads)) {
      check(lead, scene.workspace.events[lead.id], scene, (problem) =>
        report(`${lead.id}: ${problem}`),
      );
    }
  };
}

const say = (at: number) => new Date(at).toString().slice(0, 21);

export const WORKSPACE_RULES: Record<string, Rule> = {
  "keeps every history in order and never ahead of now": eachContact(
    (lead, events, { now }, report) => {
      events.forEach((event, i) => {
        if (event.at > now) report(`a ${event.kind} happens in the future`);
        if (i > 0 && event.at < events[i - 1].at) report(`a ${event.kind} is out of order`);
      });
      if (events[0].at !== lead.createdAt) report("history does not start when they arrived");
      if (events.at(-1)?.at !== lead.lastActivityAt) report("lastActivityAt is not the last event");
    },
  ),

  "works out after-hours from the opening hours": eachContact((lead, _, { industry }, report) => {
    if (lead.afterHours === isOpen(industry.schedule, lead.createdAt)) report("afterHours is wrong");
  }),

  "books visits only when the business does them": (
    { vertical, industry: { schedule }, workspace, now },
    report,
  ) => {
    for (const { title, customer, startAt, durationMin } of workspace.appointments) {
      const day = new Date(startAt);
      const visit = `${vertical.id} ${title} for ${customer}`;
      if (startAt > now) {
        if (!startsOn(schedule, day, durationMin).includes(startAt)) {
          report(`${visit} starts at an odd time: ${say(startAt)}`);
        }
      } else if (!isWorkday(schedule, day) && !isOpen(schedule, startAt)) {
        report(`${visit} was on a closed day: ${say(startAt)}`);
      }
      if (isHoliday(day)) report(`${visit} is on a holiday`);
    }
  },

  "marks past visits as over and future ones as ahead": ({ vertical, workspace, now }, report) => {
    for (const { title, customer, startAt, status } of workspace.appointments) {
      const isAhead = status === "confirmed" || status === "held";
      if (status !== "cancelled" && isAhead !== startAt > now) {
        report(`${vertical.id} ${title} for ${customer} is ${status} at ${say(startAt)}`);
      }
    }
  },

  "never has one person in two places": ({ vertical, workspace }, report) => {
    const live = workspace.appointments.filter((visit) => visit.status !== "cancelled");
    live.forEach(({ assigneeId, startAt, durationMin, title, customer }, i) => {
      if (!isFree(live.slice(i + 1), assigneeId, startAt, durationMin)) {
        report(`${vertical.id} ${assigneeId} is double-booked: ${title} for ${customer}`);
      }
    });
  },

  "puts each lead on the board once, in its own stage, and nobody else": (
    { vertical, workspace },
    report,
  ) => {
    const cards = STAGE_KEYS.flatMap((stage) => workspace.board[stage].map((id) => ({ id, stage })));
    const leads = Object.values(workspace.leads).filter((lead) => lead.kind === "lead");
    if (new Set(cards.map(({ id }) => id)).size !== cards.length) {
      report(`${vertical.id} has a card twice`);
    }
    if (cards.length !== leads.length) {
      report(`${vertical.id} has ${leads.length} leads and ${cards.length} cards`);
    }
    for (const { id, stage } of cards) {
      if (workspace.leads[id]?.stage !== stage) report(`${id} is in the wrong column`);
    }
  },

  "resolves every reference": ({ vertical, workspace }, report) => {
    const { leads, events, appointments, quotes, sequences } = workspace;
    const isOnTeam = (id: string) => vertical.team.some((member) => member.id === id);
    for (const lead of Object.values(leads)) {
      if (!lead.id.startsWith(`${vertical.id}_`)) report(`${lead.id} does not carry its industry`);
      if (!vertical.services.some(({ id }) => id === lead.serviceId)) {
        report(`${lead.id} wants an unknown service`);
      }
      if (!isOnTeam(lead.assigneeId)) report(`${lead.id} belongs to nobody`);
      if (lead.duplicateOf && leads[lead.duplicateOf]?.phone !== lead.phone) {
        report(`${lead.id} duplicates a different number`);
      }
      const steps = sequences.find(({ id }) => id === lead.sequence?.sequenceId)?.steps;
      if (lead.sequence && !steps?.[lead.sequence.stepIndex]) {
        report(`${lead.id} is in an unknown sequence step`);
      }
      for (const event of events[lead.id]) {
        const isTheirs = ({ leadId }: { leadId: string | null }) => leadId === lead.id;
        if (
          event.kind === "booking" &&
          !appointments.some((visit) => visit.id === event.appointmentId && isTheirs(visit))
        ) {
          report(`${lead.id} booked a visit that does not exist`);
        }
        if (
          event.kind === "quote" &&
          !quotes.some((quote) => quote.id === event.quoteId && isTheirs(quote))
        ) {
          report(`${lead.id} mentions a quote that does not exist`);
        }
      }
    }
    for (const { leadId, assigneeId, title } of appointments) {
      if (leadId && !leads[leadId]) report(`${title} is for an unknown lead`);
      if (!isOnTeam(assigneeId)) report(`${title} is for nobody on the team`);
    }
    for (const { leadId, number } of quotes) {
      if (!leads[leadId]) report(`${number} is for an unknown lead`);
    }
  },

  "gives every record its own id": ({ vertical, workspace }, report) => {
    const lists = {
      event: Object.values(workspace.events).flat(),
      visit: workspace.appointments,
      quote: workspace.quotes,
      "quote line": workspace.quotes.flatMap((quote) => quote.items),
      sequence: workspace.sequences,
      "sequence step": workspace.sequences.flatMap((sequence) => sequence.steps),
    };
    for (const [name, items] of Object.entries(lists)) {
      if (new Set(items.map(({ id }) => id)).size !== items.length) {
        report(`${vertical.id} repeats a ${name} id`);
      }
    }
    const numbers = workspace.quotes.map((quote) => quote.number);
    if (new Set(numbers).size !== numbers.length) report(`${vertical.id} repeats a quote number`);
  },
};

/** Runs a rule in every scene. The result has one line for each distinct problem. */
export function broken(scenes: { name: string; scene: Scene }[], rule: Rule): string[] {
  const problems = new Map<string, string>();
  for (const { name, scene } of scenes) {
    rule(scene, (problem) => {
      if (!problems.has(problem)) problems.set(problem, name);
    });
  }
  return [...problems].map(([problem, name]) => `${problem} (${name})`);
}
