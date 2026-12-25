import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { at, FALLBACK_BASE } from "../clock";
import { simulate } from "../simulate";
import { nudge } from "../world";

const DATE = new Date(2026, 0, 14, 9, 41);

/** A fresh store each time, since the runner keeps its timers at module level. */
async function fresh() {
  vi.resetModules();
  const { useSim } = await import("../store");
  return useSim;
}

const words = (s: { world: ReturnType<typeof simulate> }) => s.world.messages.flatMap((m) => (m.kind === "text" ? [m.text] : []));

beforeEach(() => {
  vi.useFakeTimers({ now: DATE });
  vi.stubGlobal("window", globalThis);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the live store", () => {
  it("starts on the visitor's own date", async () => {
    const sim = await fresh();
    expect(sim.getState().world.base).toBe(FALLBACK_BASE);
    sim.getState().boot({ date: new Date(2027, 5, 1, 22, 0) });
    expect(sim.getState().world.base).toBe(Date.UTC(2027, 5, 1, 9, 41));
    expect(sim.getState().ready).toBe(true);
  });

  it("shows the visitor's text at once, then dots, then the reply", async () => {
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().play("dinner");
    expect(words(sim.getState()).at(-1)).toBe("Book dinner for 4 Friday");
    expect(sim.getState()).toMatchObject({ busy: true, typing: false });
    await vi.advanceTimersByTimeAsync(900);
    expect(sim.getState().typing).toBe(true);
    expect(sim.getState().world.messages.find((m) => m.from === "me")?.status).toBe("read");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(sim.getState()).toMatchObject({ busy: false, typing: false });
    expect(sim.getState().world.offers[0]).toBe("Book it");
  });

  it("ends up exactly where an instant replay does", async () => {
    const sim = await fresh();
    sim.getState().boot();
    for (const text of ["Book dinner for 4 Friday", "Something earlier", "Book it", "Text the group", "Send it"]) {
      sim.getState().send(text);
      await vi.advanceTimersByTimeAsync(20_000);
    }
    const { world } = sim.getState();
    const again = simulate(world.base, world.log);
    expect(again.messages.map((m) => ({ ...m, at: 0 }))).toEqual(world.messages.map((m) => ({ ...m, at: 0 })));
    expect(again.events).toEqual(world.events);
    expect(again.memories.map((m) => m.text)).toEqual(world.memories.map((m) => m.text));
  });

  it("finishes the current reply when the visitor texts over it", async () => {
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().play("dinner");
    await vi.advanceTimersByTimeAsync(1000);
    sim.getState().send("book it");
    const said = words(sim.getState());
    expect(said.at(-1)).toBe("book it");
    expect(said.at(-2)).toContain("Want it?");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sim.getState().world.events.some((e) => e.key.startsWith("table-"))).toBe(true);
  });

  it("types by itself until someone steps in", async () => {
    const sim = await fresh();
    sim.getState().boot();
    const typed = sim.getState().typeAndSend("Book dinner for 4 Friday", { scenario: "dinner", auto: true });
    await vi.advanceTimersByTimeAsync(400);
    expect(sim.getState().draft.length).toBeGreaterThan(2);
    sim.getState().interrupt();
    await vi.advanceTimersByTimeAsync(3000);
    expect(await typed).toBe(false);
    expect(sim.getState().draft).toBe("");
    expect(sim.getState().world.messages.some((m) => m.from === "me")).toBe(false);
  });

  it("doesn't count the opening demo as the visitor's text", async () => {
    const sim = await fresh();
    sim.getState().boot();
    void sim.getState().typeAndSend("Book dinner for 4 Friday", { scenario: "dinner", auto: true });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sim.getState().touched).toBe(false);
    expect(sim.getState().world.log[0]).toMatchObject({ auto: true });
  });

  it("really rings a timer", async () => {
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send("set a timer for 2 minutes");
    await vi.advanceTimersByTimeAsync(100_000);
    expect(words(sim.getState()).at(-1)).not.toBe("Time’s up.");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(words(sim.getState())).toContain("Time’s up.");
    expect(nudge(sim.getState().world, "timer")?.status).toBe("done");
    // Once, not every second from now on.
    await vi.advanceTimersByTimeAsync(60_000);
    expect(words(sim.getState()).filter((x) => x === "Time’s up.")).toHaveLength(1);
  });

  it("rings a daily reminder once and lines up the next", async () => {
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send("remind me every day at 9:43am to stretch");
    await vi.advanceTimersByTimeAsync(200_000);
    expect(words(sim.getState()).filter((x) => x === "Stretch.")).toHaveLength(1);
    expect(nudge(sim.getState().world, "r-stretch")).toMatchObject({ status: "scheduled", at: at(FALLBACK_BASE, 9, 43) + 86_400_000 });
  });

  it("delivers a reminder that a scenario skips over", async () => {
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send("remind me in 20 minutes to take the bread out");
    await vi.advanceTimersByTimeAsync(8000);
    sim.getState().play("flight");
    await vi.advanceTimersByTimeAsync(30_000);
    expect(words(sim.getState()).some((x) => x.includes("take the bread out") && x.startsWith("Your "))).toBe(true);
  });

  it("forgets by tap and takes it back", async () => {
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().forgetMemory("seat-window");
    expect(sim.getState().world.memories.some((m) => m.key === "seat-window")).toBe(false);
    expect(sim.getState().undo?.label).toContain("Window seat");
    sim.getState().undoLast();
    expect(sim.getState().world.memories.some((m) => m.key === "seat-window")).toBe(true);
    expect(sim.getState().world.log).toHaveLength(0);
  });

  it.each([
    [{ ok: true, json: async () => ({ ok: true, stored: true }) }, "I’ll email you the minute"],
    [{ ok: true, json: async () => ({ ok: true, stored: false }) }, "nothing was saved"],
    [{ ok: false, json: async () => ({ ok: false }) }, "didn’t save"],
  ])("only says you're on the list when you are", async (response, expected) => {
    vi.stubGlobal("fetch", vi.fn(async () => response));
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send("me@example.com");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(words(sim.getState()).slice(3).join(" ")).toContain(expected);
    if (expected !== "I’ll email you the minute") expect(words(sim.getState()).slice(3).join(" ")).not.toContain("I’ll email you the minute");
    // A replay of the same conversation tells the same story.
    const { world } = sim.getState();
    expect(words({ world: simulate(world.base, world.log) })).toEqual(words(sim.getState()));
  });

  it("owns up even when the visitor has already moved on", async () => {
    let answer: (response: unknown) => void = () => {};
    vi.stubGlobal("fetch", vi.fn(() => new Promise((done) => (answer = done))));
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send("me@example.com");
    await vi.advanceTimersByTimeAsync(1000);
    sim.getState().send("what's on today");
    await vi.advanceTimersByTimeAsync(100);
    answer({ ok: true, json: async () => ({ ok: true, stored: false }) });
    await vi.advanceTimersByTimeAsync(10_000);
    expect(words(sim.getState()).join(" ")).toContain("nothing was saved");
  });

  it("picks the thread back up after a reload, but not the next day", async () => {
    const box = new Map<string, string>();
    vi.stubGlobal("sessionStorage", { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => box.set(k, v), removeItem: (k: string) => box.delete(k) });
    const first = await fresh();
    first.getState().boot();
    first.getState().send("remind me to call mom at 6");
    await vi.advanceTimersByTimeAsync(10_000);
    const again = await fresh();
    again.getState().boot();
    expect(words(again.getState())).toEqual(words(first.getState()));
    expect(again.getState()).toMatchObject({ touched: true, busy: false });
    const later = await fresh();
    later.getState().boot({ date: new Date(2026, 0, 15, 8, 0) });
    expect(later.getState().world.log).toHaveLength(0);
    first.getState().reset();
    expect(box.size).toBe(0);
  });

  it("starts over", async () => {
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().play("call");
    await vi.advanceTimersByTimeAsync(2000);
    sim.getState().reset();
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sim.getState().world.messages.some((m) => m.from === "me")).toBe(false);
    expect(sim.getState()).toMatchObject({ busy: false, typing: false, draft: "" });
  });
});

describe("texts the rules can't answer", () => {
  const QUESTION = "what's the tallest building in chicago?";
  const answer = (steps: unknown) => Promise.resolve(Response.json({ ok: true, steps }));
  const said = (s: { world: ReturnType<typeof simulate> }) => s.world.messages.flatMap((m) => (m.kind === "text" && m.from === "pilot" ? [m.text] : []));

  it("asks the model, and says the same thing again after a reload", async () => {
    const fetch = vi.fn(() => answer([{ do: "say", text: "The Willis Tower, 1,451 feet." }, { do: "remember", memory: { topic: "you", text: "Curious about Chicago" } }]));
    vi.stubGlobal("fetch", fetch);
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send(QUESTION);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(fetch).toHaveBeenCalledOnce();
    expect(said(sim.getState())).toEqual([...said({ world: simulate(sim.getState().world.base, []) }), "The Willis Tower, 1,451 feet."]);
    expect(sim.getState()).toMatchObject({ busy: false, typing: false });
    expect(sim.getState().world.offers).toHaveLength(3);
    const { world } = sim.getState();
    const again = simulate(world.base, JSON.parse(JSON.stringify(world.log)));
    expect(again.messages).toEqual(world.messages);
    expect(again.memories).toEqual(world.memories);
  });

  it("keeps the open question open", async () => {
    vi.stubGlobal("fetch", vi.fn(() => answer([{ do: "say", text: "Willis Tower." }])));
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().play("dinner");
    await vi.advanceTimersByTimeAsync(20_000);
    sim.getState().send(QUESTION);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(sim.getState().world.ask?.id).toBe("table");
    sim.getState().send("Book it");
    await vi.advanceTimersByTimeAsync(20_000);
    expect(sim.getState().world.messages.findLast((m) => m.kind === "card")).toMatchObject({ card: { kind: "reservation", state: "booked" } });
  });

  it("asks only once when no model is connected", async () => {
    const fetch = vi.fn(() => answer(null));
    vi.stubGlobal("fetch", fetch);
    const sim = await fresh();
    sim.getState().boot();
    for (const text of [QUESTION, "who won the 1987 world series?"]) {
      sim.getState().send(text);
      await vi.advanceTimersByTimeAsync(15_000);
    }
    expect(fetch).toHaveBeenCalledOnce();
    const { world } = sim.getState();
    expect(simulate(world.base, world.log).messages.map((m) => ({ ...m, at: 0 }))).toEqual(world.messages.map((m) => ({ ...m, at: 0 })));
  });

  it("falls back to its own answer when the model fails or takes too long", async () => {
    vi.stubGlobal("fetch", vi.fn(() => Promise.reject(new TypeError("offline"))));
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send(QUESTION);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(said(sim.getState()).join(" ")).toMatch(/rather say so than guess|past what this demo knows/);
    expect(sim.getState().busy).toBe(false);
  });

  it("lets a new text cut in while the model is thinking", async () => {
    vi.stubGlobal("fetch", vi.fn(() => new Promise(() => {})));
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send(QUESTION);
    await vi.advanceTimersByTimeAsync(3000);
    expect(sim.getState().typing).toBe(true);
    sim.getState().send("add milk to my list");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(sim.getState().world.tasks.some((k) => k.title === "Milk")).toBe(true);
    const { world } = sim.getState();
    expect(simulate(world.base, world.log).messages.map((m) => ({ ...m, at: 0 }))).toEqual(world.messages.map((m) => ({ ...m, at: 0 })));
  });

  it("never sends a card number anywhere", async () => {
    const fetch = vi.fn(() => answer(null));
    vi.stubGlobal("fetch", fetch);
    const sim = await fresh();
    sim.getState().boot();
    sim.getState().send("my card is 4111 1111 1111 1111 what do you think?");
    await vi.advanceTimersByTimeAsync(15_000);
    expect(fetch).not.toHaveBeenCalled();
  });
});
