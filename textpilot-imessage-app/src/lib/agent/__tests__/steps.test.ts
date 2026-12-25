import { describe, expect, it } from "vitest";
import { DAY, FALLBACK_BASE, HOUR } from "@/lib/sim/clock";
import { simulate } from "@/lib/sim/simulate";
import { receive } from "@/lib/sim/world";
import { requestFor } from "../ask";
import { readSteps } from "../steps";

const now = FALLBACK_BASE;

describe("reading a model's answer", () => {
  it("keeps what fits", () => {
    expect(
      readSteps(
        [
          { do: "say", text: "  It's   done. " },
          { do: "nudge", nudge: { title: "Call the vet", at: now + 3 * HOUR, repeat: "weekly", status: "done", key: "trash" } },
          { do: "event", event: { title: "Vet", start: now + DAY, end: now + DAY + HOUR, place: "Church Street" } },
          { do: "task", task: { title: "Buy cat food", due: now - DAY } },
          { do: "offer", options: ["Thanks", "Thanks", "Make it 4", "Cancel it", "One too many"] },
        ],
        now,
      ),
    ).toEqual([
      { do: "say", text: "It’s done." },
      { do: "nudge", nudge: { key: "r-ai-call-the-vet", title: "Call the vet", at: now + 3 * HOUR, repeat: "weekly", status: "scheduled" } },
      { do: "event", event: { key: `ai-vet-${now + DAY}`, title: "Vet", start: now + DAY, end: now + DAY + HOUR, place: "Church Street", status: "confirmed" } },
      { do: "task", task: { key: "ai-buy-cat-food", title: "Buy cat food", done: false } },
      { do: "offer", options: ["Thanks", "Make it 4", "Cancel it"] },
    ]);
  });

  it("drops anything the model isn't allowed to do", () => {
    const steps = readSteps(
      [
        { do: "say", text: "ok" },
        { do: "card", card: { kind: "outbound", to: "Jake", state: "sent" } },
        { do: "patch", key: "table", card: { state: "booked" } },
        { do: "effect", effect: { type: "waitlist", email: "a@b.co" } },
        { do: "forget", key: "home" },
        { do: "nudge", nudge: { title: "Yesterday", at: now - HOUR } },
        { do: "event", event: { title: "Backwards", start: now + 2 * HOUR, end: now + HOUR } },
        { do: "remember", memory: { text: "Card is 4111 1111 1111 1111" } },
        null, 7, "say", [],
      ],
      now,
    );
    expect(steps).toEqual([{ do: "say", text: "ok" }]);
  });

  it("is nothing without words, and never floods the thread", () => {
    expect(readSteps([{ do: "task", task: { title: "x" } }], now)).toBeNull();
    expect(readSteps("nope", now)).toBeNull();
    expect(readSteps(null, now)).toBeNull();
    expect(readSteps(Array.from({ length: 50 }, (_, i) => ({ do: "say", text: `line ${i}` })), now)).toHaveLength(3);
    expect(readSteps([{ do: "say", text: "x".repeat(601) }], now)).toBeNull();
  });
});

describe("what a model is told", () => {
  it("has the conversation so far, without the new text twice", () => {
    const w = receive(simulate(now, [{ t: "text", text: "Book dinner for 4 Friday", scenario: "dinner" }]), "Book it");
    const req = requestFor(w, "Book it");
    expect(req.thread.at(-1)?.from).toBe("pilot");
    expect(req.thread.map((m) => m.text)).toContain("Book dinner for 4 Friday");
    expect(req.thread.map((m) => m.text)).not.toContain("Book it");
    expect(JSON.stringify(req).length).toBeLessThan(12_000);
  });
});
