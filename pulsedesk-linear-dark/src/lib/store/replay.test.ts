/**
 * Somebody works in the demo, closes it and opens it again later. Everything they did
 * has to be there, on top of sample data that is as fresh as on the first day.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { INDUSTRIES, VERTICALS } from "@/lib/data";
import {
  isFree,
  nextFreeSlot,
  saySlot,
  saySlotInFull,
  workdaysUntil,
} from "@/lib/data/calendar";
import { type Scene, WORKSPACE_RULES, broken } from "@/lib/data/workspace-rules";
import {
  type Appointment,
  type Lead,
  VERTICAL_IDS,
  type VerticalId,
  type Workspace,
} from "@/lib/types";
import { changesIn } from "./changes";
import { problemWith } from "./checks";
import { plantAll } from "./persistence";
import { usePulse } from "./pulse";
import { replay } from "./replay";
import { plant } from "./sample";

// A zone with daylight saving, whatever the machine is set to.
process.env.TZ = "America/Chicago";

const MINUTE = 60_000;

const STARTS: [name: string, at: Date][] = [
  ["on a Monday morning", new Date(2027, 0, 11, 10, 5)],
  ["on a Friday before closing", new Date(2027, 3, 16, 16, 50)],
  ["the night before the clocks change", new Date(2027, 2, 13, 22, 0)],
  ["on New Year's Eve", new Date(2027, 11, 31, 21, 30)],
];

/** The session takes ten minutes, and what is saved is from a minute after. */
const SESSION = 10 * MINUTE;

/** [what it is called, days later, hour, minute]. No hour: a moment later. */
const RETURNS: [name: string, days: number, hour?: number, minute?: number][] = [
  ["a moment later", 0],
  ["just before midnight", 0, 23, 58],
  ["the next morning", 1, 8, 0],
  ["after a weekend", 3, 9, 15],
  ["ten days later", 10, 17, 40],
  ["two months later", 61, 12, 0],
  ["half a year later", 183, 10, 30],
];

function later(from: Date, [, days, hour, minute]: (typeof RETURNS)[number]): number {
  if (hour === undefined) return from.getTime() + SESSION + 90_000;
  return new Date(from.getFullYear(), from.getMonth(), from.getDate() + days, hour, minute).getTime();
}

interface Session {
  id: VerticalId;
  start: string;
  at: Date;
  before: Workspace;
  workspace: Workspace;
  visitId: string;
  /** Who it happened to, by what happened. */
  people: Record<"won" | "texted" | "called" | "booked" | "enrolled" | "dropped", string>;
  simulated: string;
  calledOff: string;
}

const isSeasonal = ({ verticalId, name }: Lead) =>
  INDUSTRIES[verticalId].contacts.some((seed) => seed.name === name && seed.months);

/** A busy ten minutes with every kind of change the app can make. */
function work(id: VerticalId, start: string, at: Date): Session {
  vi.setSystemTime(at);
  const now = at.getTime();
  usePulse.setState({ verticalId: id, workspaces: plantAll(now) });
  const pulse = usePulse.getState();
  const before = pulse.workspaces[id];
  const workspace = () => usePulse.getState().workspaces[id];
  const { schedule } = INDUSTRIES[id];
  const { agentName } = VERTICALS[id].business;

  /* People who are in the sample all year first: they are still there on the way back. */
  const pool = Object.values(workspace().leads)
    .filter((lead) => lead.kind === "lead" && !lead.duplicateOf)
    .sort((a, b) => Number(isSeasonal(a)) - Number(isSeasonal(b)));
  const take = (isRight: (lead: Lead) => boolean) => {
    const index = pool.findIndex((lead) => isRight(lead) && lead.textConsent !== "opted_out");
    if (index === -1) throw new Error(`${id} has nobody for this`);
    return pool.splice(index, 1)[0];
  };

  const called = take((lead) => lead.firstResponseMs === null);
  pulse.appendEvent(called.id, {
    kind: "call",
    at: now,
    direction: "out",
    outcome: "answered",
    durationSec: 95,
    note: "Wants us to come by.",
  });

  const won = take((lead) => lead.stage === "quoted");
  pulse.moveLead(won.id, "won", 1);

  const texted = take((lead) => lead.stage === "qualified");
  vi.setSystemTime(now + MINUTE);
  pulse.sendMessage(texted.id, "This is the office. Give me five minutes.");
  vi.setSystemTime(now + 2 * MINUTE);
  pulse.appendEvent(texted.id, {
    kind: "message",
    at: Date.now(),
    channel: "sms",
    direction: "in",
    author: "customer",
    body: "ok thx",
  });

  const booked = take((lead) => lead.stage === "new" || lead.stage === "qualified");
  const service = VERTICALS[id].services[0];
  const slotFor = (assigneeId: string, from = now + 24 * 60 * MINUTE) =>
    nextFreeSlot(schedule, workspace().appointments, {
      from,
      minutes: service.durationMin,
      assigneeId,
    });
  const book = (lead: Lead, startAt: number) =>
    pulse.bookAppointment(lead.id, {
      title: "First visit",
      customer: lead.name,
      assigneeId: lead.assigneeId,
      startAt,
      durationMin: service.durationMin,
      location: lead.city,
      status: "confirmed",
      bookedBy: "human",
    });
  const visitId = book(booked, slotFor(booked.assigneeId));
  /* The soonest there is, which may be over by the time they come back. */
  book(won, slotFor(won.assigneeId, now));

  const enrolled = take((lead) => lead.sequence === undefined);
  pulse.enrollInSequence(enrolled.id, workspace().sequences[0].id);

  const dropped = take(() => true);
  pulse.setKind(dropped.id, "other");


  const simulated = `${id}_sim${start.length}`;
  const startAt = slotFor(booked.assigneeId);
  pulse.ingestLead({
    lead: {
      ...booked,
      id: simulated,
      name: "Test Caller",
      stage: "booked",
      createdAt: now,
      lastActivityAt: now + 4000,
      firstResponseMs: 2600,
      answeredBy: "ai",
      simulated: true,
      summary: `Booked for ${saySlotInFull(startAt, service.durationMin, schedule)}.`,
      sequence: undefined,
    },
    events: [
      { kind: "call", at: now, direction: "in", outcome: "missed", durationSec: 20 },
      { kind: "stage", at: now, from: null, to: "new", by: "ai" },
      {
        kind: "message",
        at: now + 2600,
        channel: "sms",
        direction: "out",
        author: "ai",
        body: `${agentName} here. Would ${saySlot(startAt, now, schedule)} work?`,
      },
      {
        kind: "message",
        at: now + 3000,
        channel: "sms",
        direction: "out",
        author: "ai",
        body: `You're set for ${saySlotInFull(startAt, service.durationMin, schedule)}.`,
      },
      { kind: "booking", at: now + 3500, appointmentId: "", label: "First visit" },
      { kind: "stage", at: now + 4000, from: "new", to: "booked", by: "ai" },
    ],
    appointment: {
      title: "First visit",
      customer: "Test Caller",
      assigneeId: booked.assigneeId,
      startAt,
      durationMin: service.durationMin,
      location: booked.city,
      status: "confirmed",
      bookedBy: "ai",
    },
  });

  const [sequence] = workspace().sequences;
  pulse.updateSequenceStep(sequence.id, sequence.steps[0].id, { body: "Still interested, {first}?" });
  pulse.setRoi({ avgTicket: 1234 });

  /* The contact page changes visits this way. */
  const change = (visit: Appointment, patch: Partial<Appointment>) =>
    usePulse.setState(({ workspaces }) => ({
      workspaces: {
        ...workspaces,
        [id]: {
          ...workspaces[id],
          appointments: workspaces[id].appointments.map((item) =>
            item.id === visit.id ? { ...item, ...patch } : item,
          ),
        },
      },
    }));
  const ahead = workspace().appointments.filter(
    (visit) => visit.leadId && !visit.id.startsWith("apt") && visit.startAt > now + SESSION,
  );
  const [moved, calledOff, handedOver] = ahead;
  change(moved, { startAt: slotFor(moved.assigneeId) });
  change(calledOff, { status: "cancelled" });
  const when = saySlotInFull(calledOff.startAt, calledOff.durationMin, schedule);
  pulse.addNote(calledOff.leadId!, `Called off for ${when}.`);
  const colleague = VERTICALS[id].team.find(
    ({ id: memberId }) =>
      memberId !== handedOver.assigneeId &&
      isFree(workspace().appointments, memberId, handedOver.startAt, handedOver.durationMin),
  )!;
  change(handedOver, { assigneeId: colleague.id });

  /* Whoever has only just been in touch hears from us twice. */
  const recent = Object.values(workspace().leads).filter(
    (lead) => now - lead.lastActivityAt < 60 * MINUTE,
  );
  for (const at of [now + 3 * MINUTE, now + SESSION]) {
    vi.setSystemTime(at);
    for (const lead of recent) pulse.addNote(lead.id, "Seen.");
  }

  return {
    id,
    start,
    at,
    before,
    workspace: workspace(),
    visitId,
    people: {
      won: won.id,
      texted: texted.id,
      called: called.id,
      booked: booked.id,
      enrolled: enrolled.id,
      dropped: dropped.id,
    },
    simulated,
    calledOff: calledOff.id,
  };
}

let sessions: Session[];
let reopened: { name: string; session: Session; scene: Scene }[];

beforeAll(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  sessions = VERTICAL_IDS.flatMap((id) => STARTS.map(([start, at]) => work(id, start, at)));
  reopened = sessions.flatMap((session) =>
    RETURNS.map((back) => {
      const { id, at, workspace } = session;
      const changes = changesIn(id, workspace, at.getTime() + SESSION + MINUTE)!;
      const now = later(at, back);
      return {
        name: `${id}, worked in ${session.start}, opened ${back[0]}`,
        session,
        /* What is saved is text, so that is what has to come back. */
        scene: {
          vertical: VERTICALS[id],
          industry: INDUSTRIES[id],
          now,
          workspace: replay(id, JSON.parse(JSON.stringify(changes)), now),
        },
      };
    }),
  );
});
afterAll(() => {
  vi.useRealTimers();
});

const each = (check: (workspace: Workspace, session: Session, now: number) => void) => {
  for (const { name, session, scene } of reopened) {
    try {
      check(scene.workspace, session, scene.now);
    } catch (error) {
      throw new Error(`${name}: ${(error as Error).message}`, { cause: error });
    }
  }
};

describe("a workspace that is opened again", () => {
  for (const [name, rule] of Object.entries(WORKSPACE_RULES)) {
    it(name, () => expect(broken(reopened, rule)).toEqual([]));
  }

  it("is one the app can open", () => {
    each((workspace, { id }) => expect(problemWith(id, workspace)).toBeNull());
  });

  it("still has leads that are minutes old, and work ahead", () => {
    each((workspace, _, now) => {
      const ages = Object.values(workspace.leads).map((lead) => now - lead.createdAt);
      expect(Math.min(...ages)).toBeLessThan(10 * MINUTE);
      const ahead = workspace.appointments.filter((visit) => visit.startAt > now);
      expect(ahead.length).toBeGreaterThan(7);
    });
  });

  it("remembers everything somebody did", () => {
    each((workspace, { id, people, before, at }, now) => {
      const { leads, events, sequences, roi, board } = workspace;
      const isAnotherDay = now - at.getTime() > 12 * 60 * MINUTE;
      const checks: Record<keyof Session["people"], (lead: Lead) => void> = {
        won(lead) {
          expect(lead.stage).toBe("won");
          expect(board.won.indexOf(lead.id)).toBe(1);
          expect(lead.needsHuman).toBeUndefined();
        },
        texted(lead) {
          expect(lead).toMatchObject({ aiPaused: true, unread: 1 });
          const [ours, theirs] = events[lead.id].filter(({ kind }) => kind === "message").slice(-2);
          expect(ours).toMatchObject({ body: "This is the office. Give me five minutes." });
          expect(theirs).toMatchObject({ author: "customer", body: "ok thx" });
          if (isAnotherDay) expect(theirs.at - ours.at).toBe(MINUTE);
        },
        called(lead) {
          const call = events[lead.id].find(({ kind, at }) => kind === "call" && at > lead.createdAt)!;
          expect(call).toMatchObject({ direction: "out", note: "Wants us to come by." });
          expect(lead.answeredBy).toBe("human");
          expect(lead.firstResponseMs).toBe(call.at - lead.createdAt);
        },
        booked(lead) {
          expect(lead.stage).toBe("booked");
        },
        enrolled(lead) {
          expect(lead.sequence).toMatchObject({
            sequenceId: sequences[0].id,
            stepIndex: 0,
            status: "active",
          });
          const age = now - lead.sequence!.enrolledAt;
          expect(age).toBeGreaterThanOrEqual(0);
          expect(age).toBeLessThan(2 * 24 * 60 * MINUTE);
        },
        dropped(lead) {
          expect(lead.kind).toBe("other");
          expect(Object.values(board).flat()).not.toContain(lead.id);
        },
      };
      for (const [what, check] of Object.entries(checks)) {
        const leadId = people[what as keyof Session["people"]];
        /* The sample follows the seasons, so some people are gone half a year later. */
        if (leads[leadId]) check(leads[leadId]);
        else expect(isSeasonal(before.leads[leadId]), `${id} lost ${leadId}`).toBe(true);
      }
      expect(sequences[0].steps[0].body).toBe("Still interested, {first}?");
      expect(roi.avgTicket).toBe(1234);
    });
  });

  it("keeps a visit at the hour it was booked for, as many working days away", () => {
    const hour = (at: number) => new Date(at).toTimeString().slice(0, 5);
    each(({ appointments }, { id, at, workspace: then, visitId }, now) => {
      const { schedule } = INDUSTRIES[id];
      const booked = then.appointments.find((visit) => visit.id === visitId)!;
      const visit = appointments.find((item) => item.id === visitId)!;
      expect(hour(visit.startAt)).toBe(hour(booked.startAt));
      expect(workdaysUntil(schedule, now, visit.startAt)).toBe(
        workdaysUntil(schedule, at.getTime(), booked.startAt),
      );
    });
  });

  it("keeps the words in step with the calendar", () => {
    each((workspace, { id, simulated, calledOff }) => {
      const { schedule } = INDUSTRIES[id];
      const off = workspace.appointments.find((visit) => visit.id === calledOff);
      if (off) {
        const when = saySlotInFull(off.startAt, off.durationMin, schedule);
        expect(off.status).toBe("cancelled");
        expect(workspace.events[off.leadId!]).toContainEqual(
          expect.objectContaining({ body: `Called off for ${when}.` }),
        );
      }
      const visit = workspace.appointments.find(({ leadId }) => leadId === simulated)!;
      const [first, second] = workspace.events[simulated].filter(({ kind }) => kind === "message");
      const inFull = saySlotInFull(visit.startAt, visit.durationMin, schedule);
      expect(first).toMatchObject({
        body: expect.stringContaining(` ${saySlot(visit.startAt, first.at, schedule)} `),
      });
      expect(second).toMatchObject({ body: `You're set for ${inFull}.` });
      expect(workspace.leads[simulated].summary).toBe(`Booked for ${inFull}.`);
    });
  });

  it("changes nothing more when it is opened twice", () => {
    for (const { name, session, scene } of reopened) {
      const { workspace, now } = scene;
      const again = replay(session.id, changesIn(session.id, workspace, now)!, now);
      expect(again, name).toEqual(workspace);
    }
  });
});

describe("visits somebody chose", () => {
  const then = new Date(2027, 1, 9, 15, 0).getTime();
  const { schedule } = INDUSTRIES.roofing;

  /** The visits on the calendar `days` later, after `change` was made to them. */
  const calendar = (days: number, change: (visits: Appointment[]) => Appointment[]) => {
    const workspace = plant("roofing", then);
    const appointments = change(workspace.appointments);
    const now = new Date(2027, 1, 9 + days, 9, 40).getTime();
    const changes = changesIn("roofing", { ...workspace, appointments }, then)!;
    return { now, visits: replay("roofing", changes, now).appointments };
  };
  const visit = (id: string, patch: Partial<Appointment>): Appointment => ({
    id,
    leadId: null,
    title: "Roof inspection",
    customer: "Test Caller",
    assigneeId: "kyle",
    startAt: then,
    durationMin: 60,
    location: "Garland",
    status: "confirmed",
    bookedBy: "human",
    ...patch,
  });

  it("gives the second one another time when two were booked for the same hour", () => {
    const startAt = nextFreeSlot(schedule, plant("roofing", then).appointments, {
      from: then + 24 * 60 * MINUTE,
      minutes: 60,
      assigneeId: "kyle",
    });
    const { visits } = calendar(7, (all) => [
      ...all,
      visit("apt_1", { startAt }),
      visit("apt_2", { startAt }),
    ]);
    const [one, two] = visits.filter(({ id }) => id.startsWith("apt"));
    expect(one.startAt).toBe(new Date(startAt).setDate(new Date(startAt).getDate() + 7));
    expect(isFree([one], "kyle", two.startAt, 60)).toBe(true);
  });

  it("leaves those that are over in the past", () => {
    for (const status of ["done", "no_show", "cancelled"] as const) {
      const startAt = then - 5 * 60 * MINUTE;
      const { now, visits } = calendar(7, (all) => [...all, visit("apt_1", { startAt, status })]);
      const over = visits.find(({ id }) => id === "apt_1")!;
      expect(over.status).toBe(status);
      expect(now - over.startAt).toBeLessThan(8 * 24 * 60 * MINUTE);
      expect(over.startAt).toBeLessThan(now);
    }
  });

  it("does not double-book somebody who took over a visit", () => {
    for (let days = 0; days < 60; days++) {
      const { visits } = calendar(days, (all) => {
        const theirs = all.filter((item) => item.assigneeId === "kyle" && item.startAt > then);
        const taken = all.find((item) => item.assigneeId !== "kyle" && item.startAt > then)!;
        const others = all.filter((item) => !theirs.includes(item));
        return others.map((item) => (item === taken ? { ...item, assigneeId: "kyle" } : item));
      });
      const live = visits.filter(({ status }) => status !== "cancelled");
      const clashes = live.filter(
        ({ assigneeId, startAt, durationMin }, i) =>
          !isFree(live.slice(i + 1), assigneeId, startAt, durationMin),
      );
      expect(clashes, `${days} days later`).toEqual([]);
    }
  });
});

it("does not count what was undone as a change", () => {
  const at = STARTS[0][1];
  vi.setSystemTime(at);
  for (const id of VERTICAL_IDS) {
    usePulse.setState({ verticalId: id, workspaces: plantAll(at.getTime()) });
    const { workspaces, setRoi, resetRoi, moveLead } = usePulse.getState();
    const [leadId] = workspaces[id].board.new;
    setRoi({ avgTicket: 5 });
    moveLead(leadId, "lost");
    expect(changesIn(id, usePulse.getState().workspaces[id], at.getTime())).not.toBeNull();
    resetRoi();
    usePulse.setState((state) => ({
      workspaces: {
        ...state.workspaces,
        /* Undo puts records back that are equal, not identical. */
        [id]: { ...state.workspaces[id], ...structuredClone(workspaces[id]) },
      },
    }));
    expect(changesIn(id, usePulse.getState().workspaces[id], at.getTime())).toBeNull();
  }
});
