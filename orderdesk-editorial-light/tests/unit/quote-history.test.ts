import { describe, expect, it } from "vitest";
import { dateLabel, waited } from "@/lib/format";
import { historyOf } from "@/lib/quote-history";
import type { Quote } from "@/lib/types";
import { stillHave } from "@/lib/versions";
import { at, event, filed, line } from "./export-fixtures";

/** What the quote page tells about a quote, from the request to the last thing that happened. */

const first = filed("Q-10444", at(1, 5, 9), { receivedAt: at(1, 5, 8, 30), lines: [line(1, { qty: 4 })] }, event("sent", at(1, 5, 10)));
const second: Quote = {
  ...filed("Q-10444", at(1, 6, 9), { receivedAt: first.receivedAt, lines: [line(1, { qty: 6 })] }),
  revision: 2,
  events: [...first.events, event("revised", at(1, 6, 9))],
};

describe("the history of a quote", () => {
  it("gives every approval its sum, and the version it filed", () => {
    expect(historyOf([first, second]).map(({ what, filing }) => [what, filing])).toEqual([
      ["Request received", undefined],
      ["Approved", { revision: 1, total: first.totals.total }],
      ["Sent to the customer", undefined],
      ["Revised and approved again", { revision: 2, total: second.totals.total }],
    ]);
  });

  it("says so where a version was not kept, and offers nothing to open", () => {
    const [, approved] = historyOf([second]);
    expect(approved).toMatchObject({ filing: { revision: 1, total: null }, note: "30 min after it came in. Revision 1 was not kept." });
  });

  it("counts a long wait in days, and not in hours", () => {
    const late = (days: number) => historyOf([{ ...first, receivedAt: new Date(Date.parse(at(1, 5, 9)) - days * 86_400_000).toISOString() }])[1].note;
    expect(late(21)).toBe("21 days after it came in");
    expect(late(668)).toBe("668 days after it came in");
    expect(late(0)).toBe("Under 1 min after it came in");
    expect(waited(125)).toBe("2 h 5 min");
  });
});

describe("a day that is not near", () => {
  const now = new Date(2027, 0, 14, 10);

  it("is said with its year", () => {
    expect(dateLabel("2025-03-04", now)).toBe("Mar 4, 2025");
    expect(dateLabel(at(1, 5), now)).toBe("Jan 5");
    // Last month is near enough, whatever its year.
    expect(dateLabel("2026-12-10", now)).toBe("Dec 10");
  });

  it("also where the quote page says what the customer has", () => {
    const year = new Date(2027, 9, 14, 10);
    expect(stillHave([first, second], year)).toContain("sent Jan 5, 2027.");
  });
});
