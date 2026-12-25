/** What each action does, and what follows from it. */

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { INDUSTRIES, VERTICALS } from "@/lib/data";
import { saySlotInFull } from "@/lib/data/calendar";
import type { Lead, NewTimelineEvent } from "@/lib/types";
import { plantAll } from "./persistence";
import { usePulse } from "./pulse";

process.env.TZ = "America/Chicago";

const NOW = new Date(2027, 2, 9, 14, 20).getTime();
const MINUTE = 60_000;

const pulse = usePulse.getState;
const roofing = () => pulse().workspaces.roofing;
const lead = (id: string) => roofing().leads[id];
const lastEvent = (id: string) => roofing().events[id].at(-1);
const find = (isRight: (lead: Lead) => boolean) =>
  Object.values(roofing().leads).find((item) => item.kind === "lead" && isRight(item))!.id;
const text = (patch: Partial<Extract<NewTimelineEvent, { kind: "message" }>>) =>
  ({
    kind: "message",
    at: Date.now(),
    channel: "sms",
    direction: "in",
    author: "customer",
    body: "Are you there?",
    ...patch,
  }) as const;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"], now: NOW });
  usePulse.setState({ verticalId: "roofing", workspaces: plantAll(NOW) });
});
afterAll(() => {
  vi.useRealTimers();
});

describe("moving a card", () => {
  it("puts it where it was dropped, writes it down and says where it was", () => {
    const { board } = roofing();
    const [, leadId] = board.quoted;
    expect(pulse().moveLead(leadId, "won", 1)).toEqual({ stage: "quoted", index: 1 });
    expect(roofing().board.won.indexOf(leadId)).toBe(1);
    expect(roofing().board.quoted).toEqual(board.quoted.filter((id) => id !== leadId));
    expect(lead(leadId).stage).toBe("won");
    expect(lastEvent(leadId)).toMatchObject({ kind: "stage", from: "quoted", to: "won" });
  });

  it("writes nothing down when it stays in its column", () => {
    const [leadId] = roofing().board.quoted;
    const history = roofing().events[leadId];
    pulse().moveLead(leadId, "quoted", 1);
    expect(roofing().board.quoted[1]).toBe(leadId);
    expect(roofing().events[leadId]).toEqual(history);
  });

  it("stops everything that waits for a lead that is won or lost", () => {
    const leadId = find((item) => item.sequence?.status === "active");
    pulse().updateLead(leadId, { needsHuman: "Wants a call" });
    pulse().moveLead(leadId, "lost");
    expect(lead(leadId).needsHuman).toBeUndefined();
    expect(lead(leadId).sequence?.status).toBe("paused");
  });

  it("does nothing for somebody who is not on the board", () => {
    const before = pulse().workspaces;
    const customer = Object.values(roofing().leads).find(({ kind }) => kind !== "lead")!;
    expect(pulse().moveLead(customer.id, "won")).toBeNull();
    expect(pulse().moveLead("roofing_nobody", "won")).toBeNull();
    expect(pulse().moveLead("nonsense", "won")).toBeNull();
    expect(pulse().workspaces).toBe(before);
  });
});

it("takes a contact off the board and puts them back", () => {
  const [leadId] = roofing().board.qualified;
  pulse().setKind(leadId, "other");
  expect(Object.values(roofing().board).flat()).not.toContain(leadId);
  pulse().setKind(leadId, "lead");
  pulse().setKind(leadId, "lead");
  expect(Object.values(roofing().board).flat().filter((id) => id === leadId)).toEqual([leadId]);
  expect(roofing().board.qualified[0]).toBe(leadId);
});

describe("getting back to somebody", () => {
  const waiting = () => find((item) => item.firstResponseMs === null);

  it("counts a text that arrived as the first answer", () => {
    const leadId = waiting();
    vi.setSystemTime(NOW + 3 * MINUTE);
    pulse().sendMessage(leadId, "Sorry we missed you.");
    const { firstResponseMs, createdAt, answeredBy, aiPaused, unread } = lead(leadId);
    expect(firstResponseMs).toBe(NOW + 3 * MINUTE - createdAt);
    expect({ answeredBy, aiPaused, unread }).toEqual({
      answeredBy: "human",
      aiPaused: true,
      unread: 0,
    });
    pulse().sendMessage(leadId, "Still there?");
    expect(lead(leadId).firstResponseMs).toBe(firstResponseMs);
  });

  it.each([
    ["a text that failed", text({ direction: "out", author: "ai", failedReason: "Landline" })],
    ["a call nobody picked up", { kind: "call", at: NOW, direction: "out", outcome: "missed" }],
    ["a note", { kind: "note", at: NOW, author: "You", body: "Call them." }],
    ["a text from them", text({})],
  ] as [string, NewTimelineEvent][])("does not count %s", (_, event) => {
    const leadId = waiting();
    pulse().appendEvent(leadId, event);
    expect(lead(leadId).firstResponseMs).toBeNull();
    expect(lead(leadId).answeredBy).toBeNull();
  });

  it("knows who answered", () => {
    const leadId = waiting();
    pulse().appendEvent(leadId, text({ direction: "out", author: "ai" }));
    expect(lead(leadId).answeredBy).toBe("ai");
  });
});

describe("what comes in", () => {
  it("is unread and stops the follow-up", () => {
    const leadId = find((item) => item.sequence?.status === "active");
    const { unread } = lead(leadId);
    pulse().appendEvent(leadId, text({}));
    expect(lead(leadId).unread).toBe(unread + 1);
    expect(lead(leadId).sequence?.status).toBe("replied");
    pulse().markRead(leadId);
    expect(lead(leadId).unread).toBe(0);
    const before = pulse().workspaces;
    pulse().markRead(leadId);
    expect(pulse().workspaces).toBe(before);
  });

  it("means no more texts when it is STOP", () => {
    const leadId = find((item) => item.sequence?.status === "active");
    pulse().appendEvent(leadId, {
      kind: "consent",
      at: Date.now(),
      to: "opted_out",
      note: "Texted STOP",
    });
    expect(lead(leadId)).toMatchObject({
      textConsent: "opted_out",
      sequence: { status: "replied" },
    });
    const history = roofing().events[leadId];
    pulse().sendMessage(leadId, "One more thing");
    expect(roofing().events[leadId]).toBe(history);
    pulse().sendMessage(leadId, "One more thing", "email");
    expect(lastEvent(leadId)).toMatchObject({ kind: "message", channel: "email" });
  });
});

describe("booking", () => {
  const { schedule } = INDUSTRIES.roofing;
  const visit = {
    title: "Roof inspection",
    customer: "Test Caller",
    assigneeId: VERTICALS.roofing.team[0].id,
    startAt: new Date(2027, 2, 11, 10, 0).getTime(),
    durationMin: 60,
    location: "Garland",
    status: "confirmed",
    bookedBy: "human",
  } as const;

  it("puts the visit on the calendar and the card in Booked, and says when", () => {
    const [leadId] = roofing().board.qualified;
    const visitId = pulse().bookAppointment(leadId, visit);
    expect(roofing().appointments.at(-1)).toEqual({ ...visit, id: visitId, leadId });
    expect(roofing().board.booked[0]).toBe(leadId);
    expect(roofing().events[leadId].slice(-2)).toMatchObject([
      {
        kind: "booking",
        appointmentId: visitId,
        label: `Roof inspection, ${saySlotInFull(visit.startAt, 60, schedule)}`,
      },
      { kind: "stage", from: "qualified", to: "booked" },
    ]);
  });

  it("leaves a card that is further along where it is", () => {
    const [leadId] = roofing().board.quoted;
    pulse().bookAppointment(leadId, visit);
    expect(lead(leadId).stage).toBe("quoted");
    expect(lastEvent(leadId)?.kind).toBe("booking");
  });

  it("links a simulated booking to its visit", () => {
    const [leadId] = roofing().board.qualified;
    const id = "roofing_sim1";
    pulse().ingestLead({
      lead: { ...lead(leadId), id, stage: "booked", simulated: true },
      events: [{ kind: "booking", at: NOW, appointmentId: "not known yet", label: "Visit" }],
      appointment: visit,
    });
    const booked = roofing().appointments.find((item) => item.leadId === id)!;
    expect(lastEvent(id)).toMatchObject({ kind: "booking", appointmentId: booked.id });
    expect(roofing().board.booked[0]).toBe(id);
  });
});

it("changes a sequence step and nothing else", () => {
  const [sequence, other] = roofing().sequences;
  const [step, ...rest] = sequence.steps;
  pulse().updateSequenceStep(sequence.id, step.id, { body: "New words", offsetMin: 5 });
  pulse().setSequenceActive(sequence.id, !sequence.active);
  expect(roofing().sequences[0]).toEqual({
    ...sequence,
    active: !sequence.active,
    steps: [{ ...step, body: "New words", offsetMin: 5 }, ...rest],
  });
  expect(roofing().sequences[1]).toBe(other);
});

it("starts one industry over and leaves the others alone", () => {
  const [leadId] = roofing().board.quoted;
  pulse().moveLead(leadId, "won");
  pulse().setVertical("medspa");
  pulse().setRoi({ avgTicket: 1 });
  const { medspa } = pulse().workspaces;
  pulse().resetVertical("roofing");
  expect(lead(leadId).stage).toBe("quoted");
  expect(pulse().workspaces.medspa).toBe(medspa);
  pulse().resetVertical();
  expect(pulse().workspaces.medspa.roi).toEqual(VERTICALS.medspa.roiDefaults);
});
