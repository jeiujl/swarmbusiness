import { describe, expect, it } from "vitest";
import { seedQuotes } from "@/lib/desk";
import { findRfq } from "@/lib/documents";
import { deskAtMidnight } from "@/lib/roi-desk";
import { measureDesk } from "@/lib/roi-measure";
import { sessionStart } from "@/lib/session";

describe("the quotes the calculator starts from", () => {
  const now = sessionStart();
  const seeds = seedQuotes();
  const before = deskAtMidnight({ quotes: seeds, filed: [], renumbered: {} }, now);

  it("leave out the sample's requests of today, at any hour", () => {
    expect(before.length).toBeGreaterThan(30);
    expect(before.filter(({ rfqId }) => findRfq(rfqId!)!.daysAgo === 0)).toEqual([]);
  });

  it("stay the same while quotes are filed, revised and answered", () => {
    const at = now.toISOString();
    const [first, second] = before;
    const filed = [
      { ...first, id: "Q-99999", createdAt: at },
      { ...second, createdAt: at, revision: 2, lines: first.lines },
    ];
    const answered = seeds
      .filter(({ id }) => id !== second.id)
      .map((quote) => ({ ...quote, events: [...quote.events, { kind: "won" as const, at, by: "Renee Kowalczyk" }] }));
    const after = deskAtMidnight({ quotes: [...filed, ...answered], filed, renumbered: {} }, now);
    expect(measureDesk(after)).toEqual(measureDesk(before));
  });
});
