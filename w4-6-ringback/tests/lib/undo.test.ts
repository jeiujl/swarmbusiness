import { describe, expect, it } from "vitest";
import { isSame, revert } from "@/lib/undo";

/** The same numbers every time, so a failure can be looked at twice. */
function dice(seed: number) {
  let state = seed;
  return (sides: number) => {
    state = (state * 1_103_515_245 + 12_345) % 2_147_483_648;
    return Math.floor((state / 2_147_483_648) * sides);
  };
}

describe("comparing by content", () => {
  it("does not care which copy it is", () => {
    const file = { log: [{ at: "x", text: "Called Marek" }], quote: null };
    expect(isSame(file, structuredClone(file))).toBe(true);
    expect(isSame(file, { ...file, quote: undefined })).toBe(false);
    expect(isSame({ a: 1 }, { a: 1, b: undefined })).toBe(false);
    expect(isSame([1, 2], [2, 1])).toBe(false);
    expect(isSame([], {})).toBe(false);
    expect(isSame(null, {})).toBe(false);
  });
});

describe("taking a change back", () => {
  it("restores what was there, down to what was never there", () => {
    const before = { patches: { a: { status: "booked" } }, files: {} };
    const after = {
      patches: { a: { status: "lost", slot: null }, b: { note: "Side gate" } },
      files: { a: { log: ["Lost"] } },
    };
    expect(revert(before, after, after)).toBe(before);
    expect(revert(before, after, structuredClone(after))).toEqual(before);
  });

  it("leaves alone what was done since", () => {
    const before = { patches: {}, files: {} };
    const after = { patches: { a: { status: "lost" } }, files: { a: { log: ["Lost"] } } };
    const now = {
      patches: { a: { status: "lost", note: "Rang twice" }, b: { status: "booked" } },
      files: { a: { log: ["Lost", "Note changed"], quote: { total: 5 } } },
    };
    expect(revert(before, after, now)).toEqual({
      patches: { a: { note: "Rang twice" }, b: { status: "booked" } },
      files: { a: { log: ["Note changed"], quote: { total: 5 } } },
    });
  });

  it("does not fight over something that was changed again", () => {
    expect(revert({ status: "booked" }, { status: "lost" }, { status: "quote_sent" })).toEqual({
      status: "quote_sent",
    });
    // Taken away since: it stays away.
    expect(revert({ note: "A" }, { note: "B" }, {})).toEqual({});
  });

  it("brings back what the change took away, in its old place", () => {
    const [a, b, c, d] = [{ id: "a" }, { id: "b" }, { id: "c" }, { id: "d" }];
    expect(revert([a, b, c], [a, c], [a, c, d])).toEqual([a, b, c, d]);
    expect(revert([a, b], [b], [b, d])).toEqual([a, b, d]);
    expect(revert({ list: [a, b] }, { list: [] as object[] }, { list: [d] })).toEqual({
      list: [a, b, d],
    });
  });

  it("does nothing the second time", () => {
    const [a, b, c] = [{ id: "a" }, { id: "b" }, { id: "c" }];
    const [before, after] = [{ runs: [a, b] }, { runs: [b] }];
    const once = revert(before, after, { runs: [b, c] });
    expect(once).toEqual({ runs: [a, b, c] });
    expect(revert(before, after, once)).toEqual(once);
  });

  it("goes day by day through a week that has two changes in it", () => {
    const week = (over: Record<number, string>) =>
      Array.from({ length: 7 }, (_, day) => over[day] ?? "8 to 6");
    const before = week({ 0: "closed", 6: "closed" });
    const after = week({ 0: "closed", 1: "7 to 6", 6: "closed" });
    const now = week({ 0: "closed", 1: "7 to 6", 6: "9 to 2" });
    expect(revert(before, after, now)).toEqual(week({ 0: "closed", 6: "9 to 2" }));
  });

  it("gives the same answer as never having made the change, whatever else happened", () => {
    interface Desk {
      patches: Record<string, Record<string, string>>;
      logs: Record<string, string[]>;
    }
    const roll = dice(41);
    const ids = ["a", "b", "c"];
    const fields = ["status", "tech", "note"];
    /** One edit: a field on a ticket, or a line in its log. Every value is new. */
    let count = 0;
    const edit = (desk: Desk, id: string, field: string): Desk => {
      const value = `${field} ${(count += 1)}`;
      return roll(2) === 0
        ? { ...desk, patches: { ...desk.patches, [id]: { ...desk.patches[id], [field]: value } } }
        : { ...desk, logs: { ...desk.logs, [id]: [...(desk.logs[id] ?? []), value] } };
    };
    for (let round = 0; round < 3000; round += 1) {
      let before: Desk = { patches: {}, logs: {} };
      for (let step = roll(5); step > 0; step -= 1) {
        before = edit(before, ids[roll(3)] ?? "a", fields[roll(3)] ?? "note");
      }
      const [id, field, other] = [ids[roll(3)] ?? "a", fields[roll(3)] ?? "note", roll(3)];
      const after = edit(before, id, field);
      // Somebody else works on another field, maybe of the same ticket.
      const change = (desk: Desk): Desk => ({
        patches: {
          ...desk.patches,
          [ids[other] ?? "b"]: { ...desk.patches[ids[other] ?? "b"], extra: String(round) },
        },
        logs: { ...desk.logs, [id]: [...(desk.logs[id] ?? []), `later ${round}`] },
      });
      expect(revert(before, after, change(after))).toEqual(change(before));
      expect(revert(before, after, after)).toBe(before);
    }
  });
});
