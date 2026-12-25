import { describe, expect, it } from "vitest";
import { INDUSTRIES, VERTICALS, buildWorkspace } from "@/lib/data";
import type { Schedule } from "@/lib/data/calendar";
import type { Appointment, TimelineEvent } from "@/lib/types";
import { type HistoryWords, historyDays } from "./history-lines";
import { openDays } from "./open-days";
import { eachLabel, priceFormat, quantityLabel, quoteTotal } from "./quote-lines";
import { reachOf } from "./reach";
import { visitKinds } from "./visit-kinds";

const at = (month: number, day: number, hour = 0, minute = 0, second = 0) =>
  new Date(2026, month - 1, day, hour, minute, second).getTime();
/** Wednesday, Jan 7 2026. */
const NOW = at(1, 7, 11);

const weekdays: Schedule = {
  hours: [null, [8, 17], [8, 17], [8, 17], [8, 17], [8, 17], null],
  workdays: [1, 2, 3, 4, 5],
  starts: ["8:00", "10:00", "13:00", "15:00"],
};
const visit = (startAt: number, patch: Partial<Appointment> = {}): Appointment => ({
  id: String(startAt),
  leadId: null,
  title: "Roof inspection",
  customer: "Someone",
  assigneeId: "deshawn",
  startAt,
  durationMin: 60,
  location: "Plano",
  status: "confirmed",
  bookedBy: "ai",
  ...patch,
});

describe("openDays", () => {
  const ask = { from: NOW, minutes: 60, assigneeId: "deshawn", count: 3 };

  it("offers what is left of today and then the next days", () => {
    expect(openDays(weekdays, [], ask).map(({ day }) => day)).toEqual([at(1, 7), at(1, 8), at(1, 9)]);
    expect(openDays(weekdays, [], ask)[0].starts).toEqual([at(1, 7, 13), at(1, 7, 15)]);
  });

  it("leaves out weekends and days that are full", () => {
    const thursday = [8, 10, 13, 15].map((hour) => visit(at(1, 8, hour)));
    const days = openDays(weekdays, thursday, ask).map(({ day }) => day);
    expect(days).toEqual([at(1, 7), at(1, 9), at(1, 12)]);
  });

  it("only minds the calendar of the person who goes", () => {
    const busy = [visit(at(1, 7, 13), { assigneeId: "kyle" })];
    expect(openDays(weekdays, busy, ask)[0].starts).toContain(at(1, 7, 13));
  });

  it("gives up on a visit that never fits", () => {
    expect(openDays(weekdays, [], { ...ask, minutes: 24 * 60 })).toEqual([]);
  });
});

describe("visitKinds", () => {
  const workspace = buildWorkspace("roofing", NOW);
  const lead = Object.values(workspace.leads).find(({ serviceId }) => serviceId === "tune-up");

  it("starts with what others with the same need get", () => {
    const [first] = visitKinds(workspace, lead!, VERTICALS.roofing);
    expect(first.title).toMatch(/tune-up/i);
    expect(first.place).toBeNull();
  });

  it("starts with the visit this contact had before", () => {
    const newcomer = { ...lead!, id: "roofing_newcomer" };
    const before = visit(at(1, 5, 10), { leadId: newcomer.id, title: "Gas fitting", bookedBy: "human" });
    const appointments = [...workspace.appointments, before];
    const kinds = visitKinds({ ...workspace, appointments }, newcomer, VERTICALS.roofing);
    expect(kinds[0].title).toBe("Gas fitting");
    expect(kinds[1].title).toMatch(/tune-up/i);
  });

  it("knows when everybody comes to the same place", () => {
    const medspa = buildWorkspace("medspa", NOW);
    const [patient] = Object.values(medspa.leads);
    const { premises } = INDUSTRIES.medspa;
    for (const kind of visitKinds(medspa, patient, VERTICALS.medspa)) expect(kind.place).toBe(premises);
  });

  it("falls back on the trade's own word when nothing was ever booked", () => {
    const kinds = visitKinds({ ...workspace, appointments: [] }, lead!, VERTICALS.roofing);
    expect(kinds).toHaveLength(1);
    expect(kinds[0].title.toLowerCase()).toBe(VERTICALS.roofing.lexicon.booking.toLowerCase());
    expect(kinds[0].minutes).toBeGreaterThan(0);
  });
});

describe("historyDays", () => {
  const words: HistoryWords = {
    name: "Gloria Espinoza",
    agentName: "Riley",
    stageLabels: VERTICALS.roofing.stageLabels,
    fill: (template) => template.replace("{first}", "Gloria"),
  };
  const step = (n: number, atMs: number): TimelineEvent => ({
    id: `s${n}`,
    kind: "ai_step",
    at: at(1, 6, 8, 14) + atMs,
    label: `Step ${n}`,
    detail: "",
    atMs,
  });
  const events: TimelineEvent[] = [
    { id: "1", kind: "call", at: at(1, 6, 8, 14), direction: "in", outcome: "missed", durationSec: 25 },
    { id: "2", kind: "stage", at: at(1, 6, 8, 14), from: null, to: "new", by: "ai" },
    step(1, 158),
    step(2, 3168),
    {
      id: "3",
      kind: "message",
      at: at(1, 6, 8, 14) + 3168,
      channel: "sms",
      direction: "out",
      author: "ai",
      body: "Hi {first}",
    },
    { id: "4", kind: "note", at: at(1, 7, 9), author: "You", body: "Rang back" },
  ];

  it("puts the newest day and the newest line first", () => {
    const days = historyDays(events, words);
    expect(days.map(({ day }) => day)).toEqual([at(1, 7), at(1, 6)]);
    expect(days[1].lines[0].what).toBe("Riley, AI, texted");
    expect(days[1].lines[0].detail).toBe("Hi Gloria");
  });

  it("folds the steps before the first reply into one line, just under the reply", () => {
    const [, day] = historyDays(events, words);
    expect(day.lines[1].what).toBe("Riley, AI, got a first reply ready in 3.2s");
    expect(day.lines[1].steps).toHaveLength(2);
    expect(day.lines.at(-1)?.what).toBe("Missed call, rang for 25 seconds");
  });

  it("does not touch the events it is given", () => {
    const copy = [...events];
    historyDays(events, words);
    expect(events).toEqual(copy);
  });

  it("copes with every contact in the sample data", () => {
    const workspace = buildWorkspace("medspa", NOW);
    for (const list of Object.values(workspace.events)) {
      const lines = historyDays(list, words).flatMap((day) => day.lines);
      expect(lines.length).toBeGreaterThan(0);
      for (const { what } of lines) expect(what).not.toMatch(/undefined|null|NaN/);
    }
  });
});

describe("reachOf", () => {
  const text = (failedReason?: string): TimelineEvent => ({
    id: String(failedReason),
    at: NOW,
    kind: "message",
    channel: "sms",
    direction: "out",
    author: "ai",
    body: "Hi",
    failedReason,
  });

  it("says when somebody asked for no texts, whatever was sent before", () => {
    expect(reachOf({ textConsent: "opted_out", tags: [] }, [text()])).toMatchObject({
      canText: false,
      label: "Do not text",
    });
  });

  it("does not text somebody who said to call", () => {
    expect(reachOf({ textConsent: "called_us", tags: ["Calls only"] }, [])).toMatchObject({
      canText: false,
      label: "Call, do not text",
    });
  });

  it("says why texts do not arrive", () => {
    expect(reachOf({ textConsent: "called_us", tags: [] }, [text(), text("Landline")])).toEqual({
      canText: false,
      label: "Texts do not arrive",
      reason: "Landline",
    });
  });

  it("goes by the last text, so one bad hour does not count for good", () => {
    const lead = { textConsent: "called_us" as const, tags: [] };
    expect(reachOf(lead, [text("Carrier error"), text()]).canText).toBe(true);
    expect(reachOf(lead, []).canText).toBe(true);
  });
});

describe("the lines of a quote", () => {
  const line = (quantity: number, unitPrice: number) => ({
    id: `${quantity}`,
    description: "",
    unit: "hour",
    quantity,
    unitPrice,
  });

  it("names amounts the way people say them", () => {
    expect(quantityLabel(1, "square")).toBe("1 square");
    expect(quantityLabel(9.5, "refinish hour")).toBe("9.5 refinish hours");
    expect(quantityLabel(90, "foot")).toBe("90 feet");
    expect(quantityLabel(9000, "sq ft")).toBe("9,000 sq ft");
  });

  it("keeps the cents of a small price", () => {
    expect(eachLabel(0.38)).toBe("$0.38");
    expect(eachLabel(1250)).toBe("$1,250");
  });

  it("shows cents on every line or on none", () => {
    const whole = { items: [line(9000, 0.38), line(2, 600)] };
    expect(whole.items.map((item) => priceFormat(whole)(item.quantity * item.unitPrice))).toEqual([
      "$3,420",
      "$1,200",
    ]);
    const cents = { items: [line(1, 194.04), line(2, 600)] };
    expect(priceFormat(cents)(1200)).toBe("$1,200.00");
    expect(priceFormat(cents)(quoteTotal(cents))).toBe("$1,394.04");
  });

  it("knows the plural of every unit in the sample data", () => {
    for (const { config } of Object.values(INDUSTRIES)) {
      const { quotes } = buildWorkspace(config.id, NOW);
      for (const { items } of quotes) {
        for (const { quantity, unit } of items) {
          expect(quantityLabel(quantity, unit)).not.toMatch(/taxs|foots|fts/);
        }
      }
    }
  });
});
