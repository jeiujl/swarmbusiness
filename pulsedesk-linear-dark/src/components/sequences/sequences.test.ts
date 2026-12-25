import { describe, expect, it } from "vitest";
import { INDUSTRIES } from "@/lib/data";
import type { Lead, Sequence, SequenceEnrollment } from "@/lib/types";
import { heldBecause } from "./held";
import { passageOf } from "./passage";
import { rosterOf, whyNot } from "./roster";
import { results, standing, unknownTokens } from "./sequence-words";
import { changesFrom, draftOf, problemsIn } from "./step-draft";
import { timelineScale } from "./timeline-scale";
import { sinceStart, splitWait, waitBefore, waitWords, withWait } from "./wait";

const DAY = 1440;
const at = (month: number, day: number, hour: number, minute = 0) =>
  new Date(2026, month - 1, day, hour, minute).getTime();
const steps = (...minutes: number[]): Sequence["steps"] =>
  minutes.map((offsetMin, i) => ({ id: `s${i + 1}`, channel: "sms", offsetMin, body: "" }));
const heights = (...minutes: number[]) =>
  timelineScale(steps(...minutes)).waits.map(({ height }) => height);

describe("timelineScale", () => {
  it("draws every wait in proportion, however far apart they are", () => {
    for (const offsets of [
      [10, 120, DAY, 3 * DAY, 6 * DAY],
      [DAY, 180 * DAY, 210 * DAY],
      [60, 1200],
      [2, 20, DAY, 2 * DAY, 3 * DAY, 4 * DAY, 10 * DAY, 30 * DAY],
    ]) {
      const { waits } = timelineScale(steps(...offsets));
      const perMinute = waits[0].height / waits[0].minutes;
      for (const { height, minutes } of waits) expect(height / minutes).toBeCloseTo(perMinute, 9);
    }
  });

  it("fits half a year on one page and still shows two hours", () => {
    const tall = (...minutes: number[]) => heights(...minutes).reduce((sum, h) => sum + h, 0);
    expect(tall(DAY, 180 * DAY, 210 * DAY)).toBeCloseTo(420);
    expect(tall(10, 120)).toBeCloseTo(96);
    expect(tall(DAY, 5 * DAY)).toBeCloseTo(280);
  });

  it("stands ticks on whole hours, days or weeks since the start", () => {
    const { each, waits } = timelineScale(steps(DAY, 180 * DAY));
    expect(each).toBe("a week");
    expect(waits[0].ticks).toEqual([]);
    /* 25 weeks between day 1 and day 180, and every fourth is a long one. */
    expect(waits[1].ticks).toHaveLength(25);
    expect(waits[1].ticks.filter(({ isLong }) => isLong)).toHaveLength(6);
    expect(waits[1].ticks[0].at).toBeCloseTo(6 / 179);
  });

  it("picks a finer ruler for a shorter sequence", () => {
    expect(timelineScale(steps(60, 1200)).each).toBe("an hour");
    expect(timelineScale(steps(10, 6 * DAY)).each).toBe("three hours");
    expect(timelineScale(steps(2 * DAY, 30 * DAY)).each).toBe("a day");
    expect(timelineScale(steps(600, 90 * DAY)).each).toBe("a day");
  });

  it("copes with no steps, one step at once and two steps at the same time", () => {
    expect(timelineScale([]).waits).toEqual([]);
    expect(heights(0)).toEqual([0]);
    expect(timelineScale(steps(DAY, DAY)).waits[1]).toEqual({ minutes: 0, height: 0, ticks: [] });
  });
});

describe("waits", () => {
  it("reads the way people say it", () => {
    expect([1, 90, 120, DAY, 30 * DAY, DAY + 360, 0].map(waitWords)).toEqual([
      "1 minute",
      "1 hour 30 minutes",
      "2 hours",
      "1 day",
      "30 days",
      "1 day 6 hours",
      "no wait",
    ]);
  });

  it("labels the ruler with as little as it can", () => {
    expect([0, 10, 120, 1200, DAY, 180 * DAY].map(sinceStart)).toEqual([
      "0",
      "10m",
      "2h",
      "20h",
      "1d",
      "180d",
    ]);
  });

  it("splits into the longest unit that fits evenly", () => {
    expect(splitWait(2 * DAY)).toEqual({ amount: 2, unit: "day" });
    expect(splitWait(600)).toEqual({ amount: 10, unit: "hour" });
    expect(splitWait(90)).toEqual({ amount: 90, unit: "minute" });
    expect(splitWait(0)).toEqual({ amount: 0, unit: "minute" });
  });

  it("moves the steps after it along and leaves the ones before it", () => {
    const list = steps(10, 120, DAY);
    expect(waitBefore(list, "s2")).toBe(110);
    expect(withWait(list, "s2", 50)).toEqual([
      { id: "s2", offsetMin: 60 },
      { id: "s3", offsetMin: DAY - 60 },
    ]);
    expect(withWait(list, "s1", 0)).toHaveLength(3);
    expect(withWait(list, "s2", 110)).toEqual([]);
    expect(withWait(list, "gone", 5)).toEqual([]);
  });
});

describe("a step being changed", () => {
  const list: Sequence["steps"] = [
    { id: "s1", channel: "sms", offsetMin: 10, body: "Hi {first}" },
    { id: "s2", channel: "email", offsetMin: DAY, subject: "Options", body: "Here they are." },
    { id: "s3", channel: "call_task", offsetMin: 3 * DAY, body: "Call {first}." },
  ];

  it("starts from what is there and changes nothing by itself", () => {
    const draft = draftOf(list, list[2]);
    expect(draft).toEqual({ stepId: "s3", subject: "", body: "Call {first}.", amount: "2", unit: "day" });
    expect(changesFrom(list, draft).size).toBe(0);
    expect(changesFrom(list, { ...draft, body: " Call {first}. " }).size).toBe(0);
  });

  it("collects the words and the later steps a new wait moves", () => {
    const draft = { ...draftOf(list, list[1]), subject: "Your options", amount: "2", unit: "day" as const };
    expect(Object.fromEntries(changesFrom(list, draft))).toEqual({
      s2: { subject: "Your options", offsetMin: 10 + 2 * DAY },
      s3: { offsetMin: 10 + 2 * DAY + 2 * DAY },
    });
  });

  it("says what is wrong before it can be saved", () => {
    const draft = draftOf(list, list[1]);
    expect(problemsIn(draft, "email")).toEqual({});
    expect(problemsIn({ ...draft, amount: "0" }, "email")).toEqual({});
    for (const amount of ["", "1.5", "-2", "two"]) {
      expect(problemsIn({ ...draft, amount }, "email").wait).toBe("Type a whole number");
    }
    expect(problemsIn({ ...draft, amount: "366", unit: "day" }, "email").wait).toBe(
      "A year is the longest wait",
    );
    expect(problemsIn({ ...draft, subject: " ", body: "\n" }, "email")).toEqual({
      subject: "An email needs a subject",
      body: "Write what goes out",
    });
    expect(problemsIn({ ...draft, subject: "" }, "sms")).toEqual({});
  });
});

describe("heldBecause", () => {
  it("says nothing about a step that is on time, or waits for the morning", () => {
    expect(heldBecause(at(1, 13, 11), at(1, 13, 11))).toBeNull();
    expect(heldBecause(at(1, 13, 20), at(1, 14, 10))).toBeNull();
    expect(heldBecause(at(1, 13, 7), at(1, 13, 10))).toBeNull();
  });

  it("names the reason a person would give", () => {
    /* Friday evening to Monday, then the Friday that is Christmas. */
    expect(heldBecause(at(1, 16, 20), at(1, 19, 10))).toBe("held over the weekend");
    expect(heldBecause(at(12, 25, 9), at(12, 28, 10))).toBe("held for the holiday");
    expect(heldBecause(at(1, 13, 12), at(1, 13, 13))).toBe("spaced out from the one before");
  });
});

describe("standing", () => {
  /* Tuesday, Jan 13, 11 AM. */
  const enrolledAt = at(1, 13, 11);
  const sequence = { steps: steps(10, DAY, 3 * DAY), active: true };
  const say = (patch: Partial<SequenceEnrollment>, active = true) =>
    standing(
      { ...sequence, active },
      { sequenceId: "x", stepIndex: 1, status: "active", enrolledAt, ...patch },
      at(1, 13, 12),
    );

  it("says what is next and when", () => {
    expect(say({})).toBe("Step 2 of 3: text, tomorrow at 11:00 AM.");
  });

  it("says why nothing is next", () => {
    expect(say({ status: "paused" })).toBe("Step 2 of 3 is on hold until you resume it.");
    expect(say({}, false)).toBe("Step 2 of 3 is on hold. This sequence is turned off.");
    expect(say({ status: "replied" })).toBe("Stopped when they replied.");
    expect(say({ status: "finished", stepIndex: 1 })).toBe("Ended after step 1 of 3.");
    expect(say({ status: "finished", stepIndex: 3 })).toBe("All 3 steps went out. No reply.");
    expect(say({ stepIndex: 3 })).toBe("All 3 steps went out. No reply.");
  });
});

describe("passageOf", () => {
  /* Tuesday, Jan 13, 11 AM. The next day at noon the first step is out and the second is due at 11 on Friday. */
  const enrolledAt = at(1, 13, 11);
  const sequence = { id: "seq", steps: steps(10, 3 * DAY, 6 * DAY), active: true };
  const enrolled: SequenceEnrollment = { sequenceId: "seq", stepIndex: 1, status: "active", enrolledAt };
  const now = at(1, 14, 12);

  it("follows someone through it", () => {
    const { startedAt, steps: standings, waited, runningStep } = passageOf(sequence, enrolled, now);
    expect(startedAt).toBe(enrolledAt);
    expect(standings).toEqual([
      { state: "sent", at: at(1, 13, 11, 10) },
      { state: "next", at: at(1, 16, 11) },
      /* Monday the 19th is no holiday here, and six days on is one. */
      { state: "later", at: at(1, 19, 11) },
    ]);
    expect(waited[0]).toBe(1);
    expect(waited[1]).toBeCloseTo(24.83 / 71.83, 2);
    expect(waited[2]).toBe(0);
    expect(runningStep).toBe(1);
  });

  it("stops the clock for someone on hold, and when the sequence is off", () => {
    for (const passage of [
      passageOf(sequence, { ...enrolled, status: "paused" }, now),
      passageOf({ ...sequence, active: false }, enrolled, now),
    ]) {
      expect(passage.steps.map(({ state }) => state)).toEqual(["sent", "held", "held"]);
      expect(passage.waited).toEqual([1, 0, 0]);
      expect(passage.runningStep).toBeNull();
    }
  });

  it("shows what a reply kept from going out", () => {
    const { steps: standings } = passageOf(sequence, { ...enrolled, status: "replied" }, now);
    expect(standings.map(({ state }) => state)).toEqual(["sent", "never", "never"]);
  });

  it("puts an overdue step first in line, with the later ones behind it", () => {
    const late = passageOf(sequence, enrolled, at(1, 21, 12));
    expect(late.steps[1]).toEqual({ state: "next", at: at(1, 21, 12) });
    expect(late.steps[2]).toEqual({ state: "later", at: at(1, 21, 15) });
    expect(late.waited[1]).toBe(1);
  });

  it("plans from now for someone who is not in it", () => {
    for (const other of [undefined, { ...enrolled, sequenceId: "another" }]) {
      const { startedAt, steps: standings } = passageOf(sequence, other, now);
      expect(startedAt).toBeNull();
      expect(standings[0]).toEqual({ state: "would", at: at(1, 14, 12, 10) });
    }
  });
});

describe("results", () => {
  it("gives the reply rate and what came of it", () => {
    expect(results({ enrolled: 58, replied: 19, booked: 11, revenue: 9840 })).toBe(
      "58 people went in. 19 replied (33%) and 11 booked, worth $9,840.",
    );
  });

  it("leaves out what the sequence is not for", () => {
    expect(results({ enrolled: 96, replied: 74, booked: 0, revenue: 0 })).toBe(
      "96 people went in. 74 replied (77%).",
    );
    expect(results({ enrolled: 1, replied: 1, booked: 1, revenue: 0 })).toBe(
      "1 person went in. 1 replied (100%) and 1 booked.",
    );
    expect(results({ enrolled: 0, replied: 0, booked: 0, revenue: 0 })).toBe(
      "Nobody went through it.",
    );
  });
});

describe("unknownTokens", () => {
  it("finds the ones that would go out as typed", () => {
    expect(unknownTokens("Hi {frist}, it's {agent}. {frist}? {}", ["first", "agent"])).toEqual([
      "{frist}",
      "{}",
    ]);
  });

  it("knows every token the sample sequences use", () => {
    const known = ["first", "business", "agent", "owner", "phone", "city"];
    for (const { sequences } of Object.values(INDUSTRIES)) {
      for (const step of sequences.flatMap((sequence) => sequence.steps)) {
        expect(unknownTokens(`${step.subject ?? ""} ${step.body}`, known)).toEqual([]);
      }
    }
  });
});

describe("rosterOf", () => {
  const sequence = { id: "seq", steps: steps(10, DAY) } as Sequence;
  const lead = (id: string, enrolled: Partial<SequenceEnrollment> | null, lastActivityAt = 0) =>
    ({
      id,
      lastActivityAt,
      textConsent: "called_us",
      sequence: enrolled && {
        sequenceId: "seq",
        stepIndex: 0,
        status: "active",
        enrolledAt: at(1, 13, 11),
        ...enrolled,
      },
    }) as unknown as Lead;

  it("puts whoever is next first and the ones on hold last", () => {
    const { inside, out } = rosterOf(
      [
        lead("held", { status: "paused" }),
        lead("later", { stepIndex: 1 }),
        lead("soon", {}),
        lead("elsewhere", { sequenceId: "other" }),
        lead("nowhere", null),
        lead("replied-first", { status: "replied" }, 1),
        lead("replied-last", { status: "replied" }, 2),
        lead("through", { stepIndex: 2 }, 0),
      ],
      sequence,
      at(1, 13, 11),
    );
    expect(inside.map((person) => person.lead.id)).toEqual(["soon", "later", "held"]);
    expect(out.map((person) => person.lead.id)).toEqual([
      "replied-last",
      "replied-first",
      "through",
    ]);
  });

  it("says who cannot be added", () => {
    expect(whyNot(lead("in", {}), sequence)).toBe("Already in it");
    expect(whyNot(lead("back", { status: "replied" }), sequence)).toBeNull();
    expect(whyNot(lead("other", { sequenceId: "other" }), sequence)).toBeNull();
    expect(whyNot({ ...lead("no", null), textConsent: "opted_out" }, sequence)).toBe(
      "Asked for no more texts",
    );
  });
});
