import { describe, expect, it } from "vitest";
import { RFQS } from "@/data/rfqs";
import { firstWords, isWeekend, receivedAt } from "@/lib/documents";
import { isoDay } from "@/lib/format";

/** 10:30 on each day of one week. The 12th is a Tuesday. */
const WEEK = [11, 12, 13, 14, 15, 16, 17].map((day) => new Date(2027, 0, day, 10, 30));
const TUESDAY = WEEK[1];

describe("when the seed requests came in", () => {
  it("is as many days ago as the request says when the demo opens on a Tuesday", () => {
    for (const rfq of RFQS.filter(({ daysAgo }) => daysAgo > 0)) {
      const day = new Date(TUESDAY);
      day.setDate(day.getDate() - rfq.daysAgo);
      expect(isoDay(receivedAt(rfq, TUESDAY)), rfq.id).toBe(isoDay(day));
    }
  });

  it("is a working day on whatever day the demo opens", () => {
    for (const now of WEEK) {
      const past = RFQS.filter(({ daysAgo }) => daysAgo > 0);
      expect(past.filter((rfq) => isWeekend(receivedAt(rfq, now))).map(({ id }) => id)).toEqual([]);
    }
  });

  it("keeps the order in which they came", () => {
    const order = (now: Date) =>
      [...RFQS].sort((a, b) => receivedAt(a, now).getTime() - receivedAt(b, now).getTime()).map(({ id }) => id);
    for (const now of WEEK) expect(order(now)).toEqual(order(TUESDAY));
  });

  it("is never later than now, however early the demo opens", () => {
    const early = new Date(2027, 0, 11, 6, 0); // a Monday
    for (const rfq of RFQS) expect(receivedAt(rfq, early) <= early, rfq.id).toBe(true);
    expect(isoDay(receivedAt({ daysAgo: 0, time: "09:10" }, early))).toBe("2027-01-08"); // Friday
  });
});

describe("the first words of a request in a list", () => {
  it("are theirs, and not the header of the mail that was pasted along", () => {
    expect(firstWords({ text: "From: Mike <mike@dorsey.example>\nSent: Tuesday\nSubject: Parts\n\nHi Renee,\n4 QO120\n" })).toBe("Hi Renee, 4 QO120");
    expect(firstWords({ text: "\n\n  4 QO120   and\t2 QO230 " })).toBe("4 QO120 and 2 QO230");
  });

  it("are the header where there is nothing else", () => {
    expect(firstWords({ text: "Subject: 4 QO120 for tomorrow" })).toBe("Subject: 4 QO120 for tomorrow");
  });
});
