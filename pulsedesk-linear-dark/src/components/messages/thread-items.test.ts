import { describe, expect, it } from "vitest";
import type { TimelineEvent } from "@/lib/types";
import { type MessageEvent, threadItems } from "./thread-items";

const NOON = new Date(2026, 11, 22, 12).getTime();
const MINUTE = 60_000;

function text(id: string, author: MessageEvent["author"], at: number): TimelineEvent {
  return {
    id,
    at,
    kind: "message",
    channel: "sms",
    direction: author === "customer" ? "in" : "out",
    author,
    body: id,
  };
}

describe("threadItems", () => {
  it("is empty for a contact with no history", () => {
    expect(threadItems([])).toEqual([]);
  });

  it("puts a divider in front of each new day", () => {
    const items = threadItems([
      text("a", "customer", NOON),
      text("b", "ai", NOON + MINUTE),
      text("c", "customer", NOON + 24 * 60 * MINUTE),
    ]);
    expect(items.map((item) => item.type)).toEqual(["day", "message", "message", "day", "message"]);
  });

  it("names the sender once per run and shows the time once at the end", () => {
    const items = threadItems([
      text("a", "customer", NOON),
      text("b", "customer", NOON + MINUTE),
      text("c", "ai", NOON + 2 * MINUTE),
    ]).filter((item) => item.type === "message");
    expect(items.map(({ starts, ends }) => [starts, ends])).toEqual([
      [true, false],
      [false, true],
      [true, true],
    ]);
  });

  it("starts a new run after a pause or an event in between", () => {
    const call: TimelineEvent = {
      id: "call",
      at: NOON + 2 * MINUTE,
      kind: "call",
      direction: "in",
      outcome: "missed",
    };
    const items = threadItems([
      text("a", "customer", NOON),
      text("b", "customer", NOON + 11 * MINUTE),
      { ...call, at: NOON + 12 * MINUTE },
      text("c", "customer", NOON + 13 * MINUTE),
    ]).filter((item) => item.type === "message");
    expect(items.every(({ starts, ends }) => starts && ends)).toBe(true);
  });

  it("starts a new run when the language changes", () => {
    const items = threadItems([
      { ...text("a", "customer", NOON), body: "Hola, necesito ayuda con el techo" } as TimelineEvent,
      { ...text("b", "customer", NOON + MINUTE), body: "sorry, wrong language" } as TimelineEvent,
    ]).filter((item) => item.type === "message");
    expect(items.map(({ language, starts }) => [language, starts])).toEqual([
      ["es", true],
      ["en", true],
    ]);
  });

  it("does not say twice that something was booked or sent", () => {
    const stage = (id: string, at: number, to: "new" | "booked" | "quoted" | "won", from: "new" | null = "new") =>
      ({ id, at, kind: "stage", from, to, by: "ai" }) satisfies TimelineEvent;
    const items = threadItems([
      stage("created", NOON, "new", null),
      { id: "b", at: NOON, kind: "booking", appointmentId: "x", label: "Roof inspection" },
      stage("echo", NOON + 1000, "booked"),
      { id: "q", at: NOON + MINUTE, kind: "quote", quoteId: "x", action: "sent", label: "Sent" },
      stage("echo-2", NOON + MINUTE, "quoted"),
      stage("moved by hand", NOON + 2 * MINUTE, "won"),
    ]);
    expect(items.map((item) => item.key)).toEqual(["day-b", "b", "q", "moved by hand"]);
  });

  it("leaves the AI's own steps out", () => {
    const step: TimelineEvent = {
      id: "s",
      at: NOON,
      kind: "ai_step",
      label: "Text back",
      detail: "",
      atMs: 1000,
    };
    expect(threadItems([step])).toEqual([]);
  });
});
