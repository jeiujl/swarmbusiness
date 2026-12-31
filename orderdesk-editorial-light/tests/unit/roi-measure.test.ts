import { describe, expect, it } from "vitest";
import { defaultsFor } from "@/lib/roi-sources";
import { byRep, byWeek, measureDesk, median, mondayOf, wholeDays } from "@/lib/roi-measure";
import type { Quote, QuoteEventKind, QuoteLine } from "@/lib/types";
import { line, quoteOf } from "./export-fixtures";

const NOW = new Date(2027, 0, 14, 11, 0);
const at = (day: number, hour = 9) => new Date(2027, 0, day, hour).toISOString();

/** A quote approved in January 2027, minutes after it arrived. */
function quote({
  day = 12,
  waited = 30,
  seconds = 120,
  by = "Renee Kowalczyk",
  lines = [line(1, { qty: 10, unitPrice: 10, cost: 7 })],
  then = [],
}: {
  day?: number;
  waited?: number;
  seconds?: number;
  by?: string;
  lines?: QuoteLine[];
  then?: QuoteEventKind[];
}): Quote {
  const created = at(day);
  return quoteOf(lines, {
    createdAt: created,
    receivedAt: new Date(Date.parse(created) - waited * 60_000).toISOString(),
    approval: { by, seconds, touches: 1 },
    events: (["approved", ...then] as const).map((kind, i) => ({ kind, by, at: at(day, 9 + i) })),
  });
}

const heldLine = (recovered: number, recoveredFrom: QuoteLine["recoveredFrom"]) =>
  line(1, { qty: 10, unitPrice: 10, cost: 7, floorPct: 0.25, recovered, recoveredFrom });

describe("median", () => {
  it("takes the middle one, or halfway between the middle two", () => {
    expect(median([9, 1, 5])).toBe(5);
    expect(median([1, 2, 3, 100])).toBe(2.5);
    expect(median([])).toBe(0);
  });
});

describe("measureDesk", () => {
  it("has nothing to say about an empty desk", () => {
    expect(measureDesk([])).toBeNull();
  });

  it("is not moved by one request that waited all weekend", () => {
    // Each was sent an hour after it was approved.
    const desk = measureDesk([quote({ waited: 10, then: ["sent"] }), quote({ waited: 20, then: ["sent"] }), quote({ waited: 4000, then: ["sent"] })])!;
    expect(desk.turnaround).toBe(80);
  });

  it("times only what the customer has got", () => {
    const desk = measureDesk([quote({ waited: 10, then: ["sent"] }), quote({ waited: 20 }), quote({ waited: 30, then: ["won"] })])!;
    expect(desk).toMatchObject({ quotes: 3, answered: 2, untimed: 1, turnaround: 50 });
    expect(measureDesk([quote({})])).toMatchObject({ quotes: 1, answered: 0, turnaround: null });
  });

  it("gives the time a person spent as an average, because a year is made of all of them", () => {
    const desk = measureDesk([quote({ seconds: 60 }), quote({ seconds: 60 }), quote({ seconds: 300 })])!;
    expect(desk.secondsAverage).toBe(140);
    expect(desk.secondsMiddle).toBe(60);
  });

  it("splits margin held by the price it was held against, and by what has been won", () => {
    const desk = measureDesk([
      quote({ lines: [heldLine(12, "requested")], then: ["sent", "won"] }),
      quote({ lines: [heldLine(5, "last-paid")] }),
      quote({ lines: [heldLine(3, "requested")], then: ["lost"] }),
    ])!;
    expect(desk.held).toMatchObject({
      lines: 3,
      value: 20,
      requested: { lines: 2, value: 15 },
      lastPaid: { lines: 1, value: 5 },
      // The floor is 7.00 / 0.75, up to the next cent: 9.34. It would have gone out at 8.80.
      onWon: { lines: 1, value: 12, sales: 100, toFloor: expect.closeTo(5.4) },
    });
    expect(desk.wonSales).toBe(100);
    expect(desk.held.requested.value + desk.held.lastPaid.value).toBe(desk.held.value);
  });

  it("does not call a revised quote won", () => {
    expect(measureDesk([quote({ then: ["won", "revised"] })])).toMatchObject({
      won: 0,
      wonSales: 0,
      held: { onWon: { lines: 0, value: 0, sales: 0, toFloor: 0 } },
    });
  });

  it("counts what a manager let through under the floor, and nothing for lines at the floor", () => {
    const under = line(1, {
      qty: 10,
      unitPrice: 8,
      cost: 7.5,
      floorPct: 0.25,
      exception: { reason: "Matched a competitor", approvedBy: "Dale Brandt" },
    });
    // The floor is 7.50 / 0.75 = 10.00, so ten of them at 8.00 gave up 20.00.
    const desk = measureDesk([quote({ lines: [under, line(2)] })])!;
    expect(desk.exceptions).toEqual({ lines: 1, value: 20 });
  });

  it("takes the floor as the price it is, a cent up, like the approvals and the reports", () => {
    const under = line(1, {
      qty: 100,
      unitPrice: 9,
      cost: 7,
      floorPct: 0.25,
      exception: { reason: "Matched a competitor", approvedBy: "Dale Brandt" },
    });
    expect(measureDesk([quote({ lines: [under] })])!.exceptions.value).toBeCloseTo(34);
  });

  it("counts stand-ins for short items, not cross-references", () => {
    const swap = (kind: "stand-in" | "cross-reference") =>
      line(1, { qty: 2, unitPrice: 30, substitution: { kind, note: "Same rating" } });
    expect(measureDesk([quote({ lines: [swap("stand-in"), swap("cross-reference")] })])!.standIns).toEqual({
      lines: 1,
      value: 60,
    });
  });
});

describe("wholeDays", () => {
  const named = (id: string, of: Parameters<typeof quote>[0]) => ({ ...quote(of), id });
  const seeds = [named("Q-1", { day: 12, then: ["sent"] }), named("Q-2", { day: 13 })];

  it("does not move with what is filed, answered or revised today", () => {
    const before = wholeDays(seeds, seeds, NOW);
    expect(before.map(({ id }) => id)).toEqual(["Q-1", "Q-2"]);
    const won = { ...seeds[0], events: [...seeds[0].events, { kind: "won" as const, by: "Renee Kowalczyk", at: at(14) }] };
    const revised = named("Q-2", { day: 14, lines: [heldLine(9, "requested")] });
    const clicked = [won, revised, named("Q-3", { day: 14 })];
    expect(measureDesk(wholeDays(clicked, seeds, NOW))).toEqual(measureDesk(before));
  });

  it("counts them from tomorrow", () => {
    const filed = [...seeds, named("Q-3", { day: 14 })];
    expect(wholeDays(filed, seeds, new Date(2027, 0, 15))).toHaveLength(3);
  });
});

describe("byWeek", () => {
  it("starts weeks on Monday, in local time", () => {
    expect(mondayOf(new Date(2027, 0, 17, 23, 59))).toEqual(new Date(2027, 0, 11));
    expect(mondayOf(new Date(2027, 0, 11, 0, 0))).toEqual(new Date(2027, 0, 11));
  });

  it("keeps a week without quotes as a gap", () => {
    const weeks = byWeek([quote({ day: 12 }), quote({ day: 1 })], NOW, String, 3);
    expect(weeks.map(({ measure }) => measure?.quotes ?? null)).toEqual([1, null, 1]);
  });

  it("puts every quote in the period in one week and no more", () => {
    const quotes = Array.from({ length: 14 }, (_, i) => quote({ day: i + 1 }));
    const weeks = byWeek(quotes, NOW, String, 3);
    expect(weeks.reduce((total, { measure }) => total + (measure?.quotes ?? 0), 0)).toBe(14);
  });
});

describe("byRep", () => {
  it("lists whoever approved the most first", () => {
    const reps = byRep([quote({}), quote({ by: "Tomas Reyes" }), quote({ by: "Tomas Reyes" })]);
    expect(reps.map(({ label, measure }) => [label, measure?.quotes])).toEqual([
      ["Tomas Reyes", 2],
      ["Renee Kowalczyk", 1],
    ]);
  });
});

describe("defaults measured on the desk", () => {
  /** A tenth of it was held at a better price. */
  const partly = (then: QuoteEventKind) =>
    quote({ lines: [heldLine(8, "requested"), line(2, { qty: 90, unitPrice: 10 })], then: [then] });

  const five = (more: Parameters<typeof quote>[0][] = []) =>
    measureDesk([...more, ...Array.from({ length: 6 - more.length }, () => ({ then: ["lost" as const] }))].map(quote));

  it("uses the desk's own numbers for a house like this one, and says so", () => {
    const { inputs, sources } = defaultsFor("regional", five());
    expect(sources.grossMargin.kind).toBe("measured");
    expect(inputs.grossMargin).toBe(30);
    expect(inputs.minutesPerRequest).toBe(2);
    expect(sources.requestsPerDay.kind).toBe("assumed");
  });

  it("counts quotes still open as lost, so the win rate is never flattered", () => {
    const desk = five([{ then: ["won"] }, { then: ["won"] }, { then: ["won"] }, {}]);
    expect(desk).toMatchObject({ quotes: 6, won: 3, lost: 2 });
    expect(defaultsFor("regional", desk).inputs.winRate).toBe(50);
  });

  it("weighs lines under the floor by value, because the year is worked out on sales", () => {
    const desk = measureDesk(Array.from({ length: 5 }, () => partly("won")))!;
    const { inputs } = defaultsFor("regional", desk);
    expect(inputs.linesUnderFloor).toBe(10);
    // Share of sales times points is the margin held, whatever the mix of lines.
    expect((inputs.linesUnderFloor / 100) * (inputs.pointsLost / 100) * desk.wonSales).toBeCloseTo(
      desk.held.onWon.toFloor,
    );
  });

  it("counts points up to the floor only, and says how much more an out-of-date price gained", () => {
    const desk = measureDesk(Array.from({ length: 5 }, () => partly("won")))!;
    const { inputs, sources } = defaultsFor("regional", desk);
    // Ten at 9.20 are 1.40 short of the floor at 9.34, and went out at 10.00.
    expect(inputs.pointsLost).toBe(1.4);
    expect(sources.pointsLost.note).toContain("8 points in all");
  });

  it("does not speak of out-of-date prices when every price only went up to the floor", () => {
    const named = line(1, { qty: 10, unitPrice: 9.34, cost: 7, floorPct: 0.25, recovered: 5.4, recoveredFrom: "requested" });
    const desk = measureDesk(Array.from({ length: 5 }, () => quote({ lines: [named], then: ["won"] })))!;
    const { inputs, sources } = defaultsFor("regional", desk);
    expect(inputs.pointsLost).toBe(5.8);
    expect(sources.pointsLost.note).toMatch(/^\$[\d,]+ of \$[\d,]+ on won quotes, counted up to the floor only\.$/);
  });

  it("counts held prices only where the customer took them", () => {
    const plain = quote({ then: ["won"] });
    const desk = measureDesk([
      partly("won"),
      ...Array.from({ length: 4 }, () => plain),
      ...Array.from({ length: 9 }, () => partly("lost")),
    ])!;
    // One held line of 100 in 1,000 + 4 x 100 won. The nine lost quotes say nothing about what is kept.
    expect(defaultsFor("regional", desk).inputs.linesUnderFloor).toBe(7.1);
  });

  it("falls back to the assumption until enough has been won to tell", () => {
    const desk = measureDesk(Array.from({ length: 8 }, (_, i) => partly(i < 4 ? "won" : "lost")));
    expect(defaultsFor("regional", desk).sources.linesUnderFloor.kind).toBe("assumed");
    expect(defaultsFor("regional", desk).sources.averageOrder.kind).toBe("measured");
  });

  it("does not lean on a handful of quotes", () => {
    const { sources } = defaultsFor("regional", measureDesk([quote({}), quote({})]));
    expect(Object.values(sources).some(({ kind }) => kind === "measured")).toBe(false);
  });
});
