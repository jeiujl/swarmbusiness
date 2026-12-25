/** The run on its clock: what somebody sees while it plays, and what is there afterwards. */

import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { INDUSTRIES, VERTICALS } from "@/lib/data";
import { WORKSPACE_RULES } from "@/lib/data/workspace-rules";
import { plantAll } from "@/lib/store/persistence";
import { usePulse } from "@/lib/store/pulse";
import { useUi } from "@/lib/store/ui";
import { VERTICAL_IDS, type VerticalId } from "@/lib/types";
import { LONGEST_MESSAGE, planNext, useSim } from "./store";
import type { SimInput } from "./types";

process.env.TZ = "America/Chicago";

/** A Tuesday morning, with everybody at work. */
const NOW = new Date(2027, 8, 21, 10, 0).getTime();
/** Longer than any run. */
const A_WHILE = 5_000;

const sim = useSim.getState;
const pulse = usePulse.getState;
const contacts = (id: VerticalId = pulse().verticalId) => Object.values(pulse().workspaces[id].leads);
const simulated = (id?: VerticalId) => contacts(id).filter((lead) => lead.simulated);
const finishedLead = () => pulse().workspaces[pulse().verticalId].leads[sim().leadId ?? ""];

function run(input: SimInput) {
  sim().start(input);
  vi.advanceTimersByTime(A_WHILE);
  return finishedLead();
}

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
  usePulse.setState({ verticalId: "roofing", workspaces: plantAll(NOW) });
  useUi.setState({ presenting: false });
  sim().reset();
});
afterAll(() => {
  vi.useRealTimers();
});

describe("one run", () => {
  it("plays its seven steps in order and ends with a booked lead", () => {
    const before = contacts().length;
    sim().start({ kind: "missed_call" });
    expect(sim()).toMatchObject({ status: "running", kind: "missed_call", outcome: null, leadId: null });
    expect(sim().totalMs).toBeGreaterThan(3500);

    let seen = 0;
    while (sim().status === "running") {
      const done = sim().steps.filter(({ state }) => state === "done").length;
      expect(done).toBeGreaterThanOrEqual(seen);
      expect(contacts()).toHaveLength(before);
      seen = done;
      vi.advanceTimersByTime(20);
    }
    expect(sim()).toMatchObject({ status: "done", outcome: "booked" });
    expect(sim().steps.map(({ state }) => state)).toEqual(Array(7).fill("done"));
    expect(contacts()).toHaveLength(before + 1);
  });

  it("puts the lead first in Booked, with the visit it promised", () => {
    const lead = run({ kind: "missed_call" });
    const { board, appointments, events } = pulse().workspaces.roofing;
    expect(board.booked[0]).toBe(lead.id);
    const visit = appointments.find(({ leadId }) => leadId === lead.id);
    expect(visit?.startAt).toBe(sim().slotAt);
    expect(events[lead.id].find((event) => event.kind === "booking")).toMatchObject({ appointmentId: visit?.id });
    expect(lead.firstResponseMs).toBe(sim().transcript.find(({ from }) => from === "ai")?.atMs);
  });

  it("types nothing before its time", () => {
    sim().start({ kind: "missed_call" });
    const { firstTextMs } = sim().run!;
    vi.advanceTimersByTime(firstTextMs - 1);
    expect(sim().transcript).toEqual([]);
    vi.advanceTimersByTime(1);
    expect(sim().transcript.map(({ from }) => from)).toEqual(["ai"]);
  });

  it("reads what somebody typed instead, for whoever they said it was", () => {
    const lead = run({ kind: "web_lead", text: "  heater is dead, 58 in the house  ", name: "Ana Whitfield-Montgomery" });
    expect(lead).toMatchObject({ name: "Ana Whitfield-Montgomery", source: "web_form", urgency: "now" });
    expect(sim().transcript[0].body).toBe("heater is dead, 58 in the house");
  });

  it("takes a message of nothing but spaces as no message", () => {
    run({ kind: "missed_call", text: "   \n " });
    expect(sim().run?.isSample).toBe(true);
    expect(sim().outcome).toBe("booked");
  });

  it("cuts a message nobody would text", () => {
    run({ kind: "missed_call", text: "roof leak ".repeat(200) });
    expect(sim().run?.scene.words.length).toBeLessThanOrEqual(LONGEST_MESSAGE);
    expect(sim().status).toBe("done");
  });
});

describe("a tab nobody looks at", () => {
  /** Browsers hold back its timers, so the next one goes off late. */
  function wakeUpAt(elapsed: number) {
    const late = vi.spyOn(performance, "now").mockReturnValue(sim().startedAt! + elapsed);
    vi.advanceTimersToNextTimer();
    late.mockRestore();
  }

  it("is where it should be as soon as it looks again", () => {
    sim().start({ kind: "missed_call" });
    wakeUpAt(sim().run!.timing.calendar.atMs + 5);
    expect(sim().steps.map(({ state }) => state).join(" ")).toBe("done done done done active pending pending");
    wakeUpAt(60_000);
    expect(sim().status).toBe("done");
    expect(simulated()).toHaveLength(1);
  });
});

describe("starting again", () => {
  it("in the middle of a run forgets the first one", () => {
    sim().start({ kind: "missed_call" });
    const { runId } = sim();
    vi.advanceTimersByTime(2000);
    sim().start({ kind: "web_lead" });
    expect(sim()).toMatchObject({ runId: runId + 1, status: "running", kind: "web_lead" });
    expect(sim().steps.map(({ state }) => state)[0]).toBe("active");
    vi.advanceTimersByTime(A_WHILE);
    expect(simulated()).toHaveLength(1);
    expect(simulated()[0].source).toBe("web_form");
  });

  it("goes through the cases: a booking, somebody for a person, somebody to turn down", () => {
    const outcomes = [0, 1, 2].map(() => {
      run({ kind: "missed_call" });
      return sim().outcome;
    });
    expect(outcomes).toEqual(["booked", "handoff", "declined"]);
    expect(simulated().map(({ stage }) => stage).sort()).toEqual(["booked", "lost", "new"]);
  });

  it("does not use up a case that never finished", () => {
    sim().start({ kind: "missed_call" });
    vi.advanceTimersByTime(1000);
    run({ kind: "missed_call" });
    expect(sim().outcome).toBe("booked");
  });

  it("counts calls and forms apart, and typed messages not at all", () => {
    run({ kind: "missed_call" });
    run({ kind: "web_lead", text: "do you do flat roofs for a store" });
    expect(run({ kind: "web_lead" }).stage).toBe("booked");
  });

  it("always shows the strongest case to somebody on a call", () => {
    useUi.setState({ presenting: true });
    const outcomes = [0, 1, 2].map(() => {
      run({ kind: "missed_call" });
      return sim().outcome;
    });
    expect(outcomes).toEqual(["booked", "booked", "booked"]);
    expect(new Set(simulated().map(({ name }) => name)).size).toBe(3);
  });
});

describe("leaving in the middle", () => {
  it("finishes in the industry it started in", () => {
    sim().start({ kind: "missed_call" });
    vi.advanceTimersByTime(1500);
    pulse().setVertical("medspa");
    expect(sim().status).toBe("running");
    vi.advanceTimersByTime(A_WHILE);
    expect(sim().status).toBe("done");
    expect(simulated("roofing")).toHaveLength(1);
    expect(simulated("medspa")).toHaveLength(0);
  });

  it("finishes at once when another run starts in the new industry", () => {
    sim().start({ kind: "missed_call" });
    vi.advanceTimersByTime(1500);
    pulse().setVertical("medspa");
    sim().start({ kind: "missed_call" });
    expect(simulated("roofing")).toHaveLength(1);
    vi.advanceTimersByTime(A_WHILE);
    expect(simulated("roofing")).toHaveLength(1);
    expect(simulated("medspa")).toHaveLength(1);
    expect(sim().run?.scene.verticalId).toBe("medspa");
  });

  it("clears a finished run when the industry changes, and starts over with the strongest case", () => {
    run({ kind: "missed_call" });
    pulse().setVertical("cleaning");
    expect(sim()).toMatchObject({ status: "idle", leadId: null, run: null });
    pulse().setVertical("roofing");
    run({ kind: "missed_call" });
    expect(sim().outcome).toBe("booked");
  });

  it("leaves nothing behind after a reset", () => {
    sim().start({ kind: "web_lead" });
    vi.advanceTimersByTime(2500);
    sim().reset();
    expect(sim()).toMatchObject({ status: "idle", steps: [], transcript: [], startedAt: null });
    vi.advanceTimersByTime(A_WHILE);
    expect(simulated()).toHaveLength(0);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("the same calendar for everybody", () => {
  it.each(VERTICAL_IDS)("never books anybody twice, however often it runs: %s", (id) => {
    pulse().setVertical(id);
    const outcomes = Array.from({ length: 40 }, (_, i) => {
      run({ kind: i % 2 ? "web_lead" : "missed_call" });
      return sim().outcome;
    });
    expect(new Set(outcomes)).toEqual(new Set(["booked", "handoff", "declined"]));
    const workspace = pulse().workspaces[id];
    const scene = { vertical: VERTICALS[id], industry: INDUSTRIES[id], now: Date.now(), workspace };
    for (const rule of Object.values(WORKSPACE_RULES)) {
      const problems: string[] = [];
      rule(scene, (problem) => problems.push(problem));
      expect(problems.filter((problem) => /sim/.test(problem) || /double-booked/.test(problem))).toEqual([]);
    }
  });

  it("gets a person when nothing is open for three weeks", () => {
    useUi.setState({ presenting: true });
    let runs = 0;
    while (run({ kind: "missed_call" }).stage === "booked" && runs < 200) runs++;
    expect(sim().outcome).toBe("handoff");
    expect(finishedLead().needsHuman).toMatch(/calls shortly/);
    expect(finishedLead().summary).toMatch(/three weeks/);
  });

  it("shows before the click what will happen after it", () => {
    const next = planNext({ kind: "missed_call" });
    run({ kind: "missed_call" });
    expect(sim().run?.scene.booking?.startAt).toBe(next.scene.booking?.startAt);
    expect(sim().run?.transcript).toEqual(next.transcript);
  });
});
