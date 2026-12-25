import { describe, expect, it } from "vitest";
import { addDays, DAY, dayStart, FALLBACK_BASE } from "@/lib/sim/clock";
import { chat, play } from "@/lib/sim/__tests__/helpers";
import { allEntries, filterEntries, history, HISTORY_DAYS, liveEntries, summarise } from "..";

const base = FALLBACK_BASE;

describe("sample history", () => {
  const entries = history(base);

  it("covers the days before today, in order, with unique ids", () => {
    expect(new Set(entries.map((e) => e.id)).size).toBe(entries.length);
    for (let i = 1; i < entries.length; i++) expect(entries[i].at).toBeGreaterThanOrEqual(entries[i - 1].at);
    expect(entries[0].at).toBeGreaterThanOrEqual(addDays(dayStart(base), -HISTORY_DAYS));
    expect(entries.at(-1)!.at).toBeLessThan(base);
  });

  it("tells the same story about yesterday when you come back tomorrow", () => {
    const later = new Map(history(base + DAY).map((e) => [e.id, e]));
    for (const e of entries.filter((x) => x.at >= base - 60 * DAY)) expect(later.get(e.id)).toEqual(e);
  });
});

describe("summaries", () => {
  const entries = history(base);
  const from = addDays(base, -30);
  const to = addDays(base, -1);
  const s = summarise(entries, from, to);

  it("adds up", () => {
    const inRange = filterEntries(entries, { from, to });
    expect(s.entries).toBe(inRange.length);
    expect(s.byDay).toHaveLength(30);
    expect(s.byDay.reduce((n, d) => n + d.count, 0)).toBe(s.entries);
    expect(s.byKind.reduce((n, k) => n + k.count, 0)).toBe(s.entries);
    expect(s.byKind.reduce((n, k) => n + k.minutes, 0)).toBe(s.minutes);
    expect(s.byHour.flat().reduce((n, x) => n + x, 0)).toBe(s.entries);
    const { asked, yes, edited, no, waiting } = s.approvals;
    expect(yes + edited + no + waiting).toBe(asked);
  });
});

describe("filters", () => {
  const entries = history(base);
  it("narrows by every condition at once", () => {
    const some = filterEntries(entries, { kinds: ["booking"], person: "Sam", q: "basil" });
    expect(some.length).toBeGreaterThan(0);
    expect(some.every((e) => e.kind === "booking" && e.people.includes("Sam"))).toBe(true);
    expect(filterEntries(entries, { q: "no such thing anywhere" })).toHaveLength(0);
  });
});

describe("this visit", () => {
  it("turns the live thread into entries", () => {
    const w = chat([play("dinner"), "Book it", "remind me to call mom at 6", "i'm vegetarian", play("receipt"), "don't send it"]);
    const live = liveEntries(w);
    expect(live.map((e) => [e.kind, e.status])).toEqual([["booking", "done"], ["reminder", "scheduled"], ["memory", "done"], ["split", "waiting"]]);
    expect(live[0]).toMatchObject({ texts: 2, approval: "yes", title: "Osteria Lena" });
    expect(allEntries(w).slice(-4)).toEqual(live);
  });

  it("files an answer under the errand it answered", () => {
    const w = chat([play("dinner"), "Somewhere cheaper", "Book it", play("package"), "Side gate is good", play("briefing"), "Send this every weekday at 7"]);
    expect(liveEntries(w).map((e) => [e.kind, e.texts, e.title])).toEqual([
      ["booking", 3, "Saffron Lane"], ["package", 2, "Trail running shoes"], ["briefing", 1, expect.any(String)], ["reminder", 1, expect.any(String)],
    ]);
  });
});
