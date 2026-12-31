import { describe, expect, it } from "vitest";
import { seedQuotes } from "@/lib/desk";
import { LEDGER_DEFAULTS, ledgerCsv, ledgerRows, ledgerTotals } from "@/lib/export/ledger";
import { quoteStatus } from "@/lib/quotes";
import { answerTo, sentCounts, whereIs } from "@/lib/sent";
import { at, event, filed, NOW } from "./export-fixtures";

/** Approved is one thing and sent another. */

const received = { receivedAt: at(1, 12, 8) };
const APPROVED = at(1, 12, 8, 20);

describe("how long a request waited for its quote", () => {
  it("runs to the moment the quote was sent, not to the approval", () => {
    expect(answerTo(filed("Q-1", APPROVED, received, event("sent", at(1, 12, 9))))).toEqual({ minutes: 60, isTimed: true });
  });

  it("is nothing yet while the quote lies on the shelf", () => {
    expect(answerTo(filed("Q-1", APPROVED, received))).toBeNull();
    expect(answerTo(filed("Q-1", APPROVED, received, event("released", at(1, 12, 9))))).toBeNull();
  });

  it("goes by the first time, because a revision answers something else", () => {
    const revised = filed("Q-1", APPROVED, received, event("sent", at(1, 12, 9)), event("revised", at(1, 13)), event("sent", at(1, 13, 10)));
    expect(answerTo({ ...revised, createdAt: at(1, 13) })).toEqual({ minutes: 60, isTimed: true });
  });

  it("runs to the approval where nobody wrote down when it went out, and says so", () => {
    const won = filed("Q-1", APPROVED, received, event("won", at(1, 13)));
    expect(answerTo(won)).toEqual({ minutes: 20, isTimed: false });
    // What was sent after they had answered is not their answer.
    const later = { ...won, createdAt: at(1, 14), events: [...won.events, event("revised", at(1, 14)), event("sent", at(1, 14, 10))] };
    expect(answerTo(later)).toEqual({ minutes: 20, isTimed: false });
  });
});

describe("where an approved quote is", () => {
  const sent = filed("Q-1", APPROVED, {}, event("sent", at(1, 12, 9)));
  const shelf = filed("Q-2", APPROVED);
  const old = { validUntil: at(1, 13) };

  it("is with the customer, on the shelf, or past its date and never sent", () => {
    expect(whereIs(sent, NOW)).toBe("sent");
    expect(whereIs(filed("Q-1", APPROVED, {}, event("won", at(1, 13))), NOW)).toBe("sent");
    expect(whereIs(shelf, NOW)).toBe("shelf");
    expect(whereIs({ ...sent, ...old }, NOW)).toBe("sent");
    expect(whereIs({ ...shelf, ...old }, NOW)).toBe("lapsed");
  });

  it("is on the shelf again once it is revised", () => {
    expect(whereIs(filed("Q-1", APPROVED, {}, event("sent", at(1, 12, 9)), event("revised", at(1, 13))), NOW)).toBe("shelf");
  });

  it("counts so that all of them add up", () => {
    const all = [sent, shelf, { ...shelf, ...old }, filed("Q-4", APPROVED)];
    expect(sentCounts(all, NOW)).toEqual({ approved: 4, sent: 1, shelf: 2, lapsed: 1 });
    expect(sentCounts([], NOW)).toEqual({ approved: 0, sent: 0, shelf: 0, lapsed: 0 });
  });

  it("is what the list of quotes calls not sent, on every quote of the demo", () => {
    const quotes = seedQuotes();
    const now = new Date(Math.max(...quotes.map(({ createdAt }) => Date.parse(createdAt))) + 3_600_000);
    const shelfNow = quotes.filter((quote) => whereIs(quote, now) === "shelf");
    expect(shelfNow.length).toBeGreaterThan(0);
    expect(shelfNow.map(({ id }) => id).sort()).toEqual(
      ledgerRows(quotes, { ...LEDGER_DEFAULTS, status: "open" }, now).map(({ id }) => id).sort(),
    );
    expect(shelfNow.every((quote) => quoteStatus(quote, now) === "open")).toBe(true);
    expect(ledgerTotals(shelfNow).total).toBeGreaterThan(0);
  });
});

describe("the list of quotes as a spreadsheet", () => {
  const cells = (text: string) => text.replace(/^\uFEFF/, "").trim().split(/\r?\n/).map((row) => row.split(","));

  it("has when a quote was sent, and the minutes up to then", () => {
    const [head, sent, shelf, untimed] = cells(
      ledgerCsv(
        [
          filed("Q-3", APPROVED, received, event("sent", at(1, 12, 9))),
          filed("Q-2", APPROVED, received),
          filed("Q-1", APPROVED, received, event("won", at(1, 13))),
        ],
        NOW,
      ).text,
    );
    const pick = (row: string[]) => ["Approved", "Sent", "Minutes to answer"].map((name) => row[head.indexOf(name)]);
    expect(pick(sent)).toEqual(["2027-01-12", "2027-01-12", "60"]);
    expect(pick(shelf)).toEqual(["2027-01-12", "", ""]);
    // Nobody wrote down when, so there is nothing to print that would be true.
    expect(pick(untimed)).toEqual(["2027-01-12", "", ""]);
  });
});
