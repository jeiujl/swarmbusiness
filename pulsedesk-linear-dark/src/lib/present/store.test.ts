import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { create } from "zustand";

vi.mock("@/lib/sim", () => ({
  useSim: create<{ status: string; runId: number; start: () => void; reset: () => void }>()(
    (set, get) => ({
      status: "idle",
      runId: 0,
      start: vi.fn(() => set({ status: "running", runId: get().runId + 1 })),
      reset: vi.fn(() => set({ status: "idle" })),
    }),
  ),
}));
vi.mock("@/lib/store/pulse", () => ({ usePulse: create(() => ({ verticalId: "roofing" })) }));

import { useSim } from "@/lib/sim";
import { usePulse } from "@/lib/store/pulse";
import { useUi } from "@/lib/store/ui";
import { OVERTIME_MS, positionAt } from "./clock";
import { readSavedPitch } from "./saved-pitch";
import { usePresentation } from "./store";

const pitch = () => usePresentation.getState();
const position = () => positionAt(pitch(), performance.now());
const runsStarted = () => vi.mocked(useSim.getState().start).mock.calls.length;
const listeners = new Set<() => void>();
const storage = new Map<string, string>();
/** Time that passes while the browser holds this tab's timers back. */
let slept = 0;

const seconds = (n: number) => vi.advanceTimersByTime(n * 1000);
const sleepThenLook = (n: number) => {
  slept += n * 1000;
  listeners.forEach((notify) => notify());
};

beforeEach(() => {
  vi.useFakeTimers();
  slept = 0;
  const now = performance.now.bind(performance);
  vi.spyOn(performance, "now").mockImplementation(() => now() + slept);
  vi.stubGlobal("document", {
    documentElement: { dataset: {} },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  });
  vi.stubGlobal("sessionStorage", {
    getItem: (key: string) => storage.get(key) ?? null,
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  });
  usePulse.setState({ verticalId: "roofing" });
  usePresentation.setState({ wordsHidden: false });
  useSim.setState({ status: "idle", runId: 0 });
  vi.mocked(useSim.getState().start).mockClear();
  vi.mocked(useSim.getState().reset).mockClear();
  pitch().start();
});

afterEach(() => {
  pitch().stop();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("going into presentation mode", () => {
  it("waits at the top for the caller to start", () => {
    expect(useUi.getState().presenting).toBe(true);
    seconds(300);
    expect(pitch()).toMatchObject({ phase: "ready", beatIndex: 0, positionMs: 0 });
    expect(runsStarted()).toBe(0);
  });

  it("clears the last call's result off the simulator", () => {
    useSim.setState({ status: "done" });
    pitch().start();
    expect(useSim.getState().status).toBe("idle");
  });

  it("goes in and out on the same key, and leaves nothing ticking", () => {
    pitch().playPause();
    pitch().toggle();
    expect(useUi.getState().presenting).toBe(false);
    expect(vi.getTimerCount()).toBe(0);
    expect(listeners.size).toBe(0);
    seconds(60);
    expect(runsStarted()).toBe(0);
    pitch().toggle();
    expect(useUi.getState().presenting).toBe(true);
    expect(pitch()).toMatchObject({ phase: "ready", beatIndex: 0 });
  });
});

describe("the pitch on its own", () => {
  it("opens each page on the second, runs over, then finishes", () => {
    pitch().playPause();
    const opened: [number, number][] = [];
    const started = performance.now();
    const stop = usePresentation.subscribe((now, before) => {
      if (now.visit !== before.visit) {
        opened.push([now.beatIndex, performance.now() - started]);
      }
    });
    seconds(60);
    expect(opened).toEqual([
      [1, 10_000],
      [2, 28_000],
      [3, 38_000],
      [4, 50_000],
    ]);
    expect(pitch().phase).toBe("overtime");
    seconds(OVERTIME_MS / 1000);
    expect(pitch().phase).toBe("finished");
    expect(vi.getTimerCount()).toBe(0);
    stop();
  });

  it("makes the missed call two and a half seconds into the proof, once", () => {
    pitch().playPause();
    seconds(12.4);
    expect(runsStarted()).toBe(0);
    seconds(0.1);
    expect(runsStarted()).toBe(1);
    expect(useSim.getState().start).toHaveBeenCalledWith({ kind: "missed_call" });
    seconds(60);
    expect(runsStarted()).toBe(1);
  });

  it("does not lose time to the pauses", () => {
    pitch().playPause();
    seconds(4.2);
    pitch().playPause();
    seconds(95);
    expect(pitch().phase).toBe("paused");
    expect(position()).toBe(4_200);
    pitch().playPause();
    seconds(5.7);
    expect(pitch().beatIndex).toBe(0);
    seconds(0.1);
    expect(pitch().beatIndex).toBe(1);
  });
});

describe("the simulated call", () => {
  it("is not repeated when the caller got there first", () => {
    pitch().playPause();
    seconds(11);
    pitch().run();
    expect(position()).toBe(11_000);
    seconds(5);
    expect(runsStarted()).toBe(1);
  });

  it("does not start over when the key is pressed twice", () => {
    pitch().run();
    pitch().run();
    expect(runsStarted()).toBe(1);
    useSim.setState({ status: "done" });
    pitch().run();
    expect(runsStarted()).toBe(2);
  });

  it("waits while the pitch is paused", () => {
    pitch().playPause();
    seconds(11);
    pitch().playPause();
    seconds(30);
    expect(runsStarted()).toBe(0);
    pitch().playPause();
    seconds(1.5);
    expect(runsStarted()).toBe(1);
  });

  it("gets its full time even when it is started late in the beat", () => {
    pitch().playPause();
    seconds(26);
    useSim.setState({ status: "done" });
    pitch().run();
    expect(runsStarted()).toBe(2);
    expect(position()).toBe(12_500);
    seconds(15);
    expect(pitch().beatIndex).toBe(1);
    seconds(0.5);
    expect(pitch().beatIndex).toBe(2);
  });

  it("brings the pitch along when it is started from another page", () => {
    pitch().playPause();
    seconds(3);
    const { visit } = pitch();
    useSim.getState().start({ kind: "web_lead" });
    expect(pitch()).toMatchObject({ phase: "running", beatIndex: 1, visit: visit + 1 });
    expect(position()).toBe(12_500);
    seconds(10);
    expect(runsStarted()).toBe(1);
  });

  it("does not start the clock if the caller had not", () => {
    pitch().run();
    expect(pitch()).toMatchObject({ phase: "ready", beatIndex: 1 });
    seconds(30);
    expect(pitch().beatIndex).toBe(1);
    pitch().playPause();
    seconds(15.5);
    expect(pitch().beatIndex).toBe(2);
    expect(runsStarted()).toBe(1);
  });

  it("can be shown again after starting over", () => {
    pitch().playPause();
    seconds(20);
    pitch().restart();
    expect(pitch()).toMatchObject({ phase: "running", beatIndex: 0, ranAtMs: null });
    expect(useSim.getState().status).toBe("idle");
    seconds(12.5);
    expect(runsStarted()).toBe(2);
  });
});

describe("a tab in the background", () => {
  it("catches up in one move instead of opening every page it missed", () => {
    pitch().playPause();
    seconds(5);
    const { visit } = pitch();
    sleepThenLook(35);
    expect(pitch()).toMatchObject({ phase: "running", beatIndex: 3, visit: visit + 1 });
    expect(position()).toBe(40_000);
    expect(runsStarted()).toBe(0);
    seconds(10);
    expect(pitch().beatIndex).toBe(4);
  });

  it("still makes the call if it comes back during the proof", () => {
    pitch().playPause();
    seconds(9);
    sleepThenLook(4);
    expect(runsStarted()).toBe(1);
    expect(position()).toBe(13_000);
  });

  it("is finished if the time ran out meanwhile", () => {
    pitch().playPause();
    seconds(5);
    sleepThenLook(600);
    expect(pitch().phase).toBe("finished");
  });
});

describe("when the caller does something else", () => {
  it("stops the clock and says why", () => {
    pitch().playPause();
    seconds(40);
    pitch().interrupt("using-page");
    expect(pitch()).toMatchObject({ phase: "paused", beatIndex: 3, hold: "using-page" });
    pitch().playPause();
    expect(pitch()).toMatchObject({ phase: "running", hold: null });
  });

  it("waits while a dialog is open", () => {
    pitch().playPause();
    seconds(5);
    useUi.getState().setPaletteOpen(true);
    expect(pitch()).toMatchObject({ phase: "paused", hold: "dialog" });
    useUi.getState().setPaletteOpen(false);
    expect(pitch().phase).toBe("paused");
  });

  it("shows the call again for another industry", () => {
    pitch().playPause();
    seconds(20);
    expect(runsStarted()).toBe(1);
    usePulse.setState({ verticalId: "medspa" });
    expect(runsStarted()).toBe(2);
    expect(position()).toBe(12_500);
    seconds(16);
    usePulse.setState({ verticalId: "cleaning" });
    expect(pitch().beatIndex).toBe(2);
    expect(runsStarted()).toBe(2);
  });

  it("leaves a clock that is not running alone", () => {
    pitch().interrupt("dialog");
    expect(pitch()).toMatchObject({ phase: "ready", hold: null });
  });

  it("waits on a page outside the pitch, then goes back to where it was", () => {
    pitch().playPause();
    seconds(30);
    pitch().follow("/contacts/roofing_dana-whitlock");
    expect(pitch()).toMatchObject({ phase: "paused", beatIndex: 2, hold: "left-pitch" });
    const { visit } = pitch();
    pitch().playPause();
    expect(pitch()).toMatchObject({ phase: "running", beatIndex: 2, visit: visit + 1, hold: null });
    expect(position()).toBe(30_000);
  });

  it("puts the words of the page they opened in front of them", () => {
    pitch().playPause();
    seconds(5);
    pitch().follow("/pricing");
    expect(pitch()).toMatchObject({ phase: "running", beatIndex: 4 });
    expect(position()).toBe(50_000);
  });

  it("ignores a page that is already the right one", () => {
    pitch().playPause();
    seconds(5);
    const before = pitch();
    pitch().follow("/");
    expect(pitch()).toBe(before);
  });

  it("ignores a beat that does not exist", () => {
    const before = pitch();
    pitch().goTo(9);
    pitch().goTo(-1);
    expect(pitch()).toBe(before);
  });
});

describe("at the end", () => {
  it("stays finished when space is pressed once too often", () => {
    pitch().playPause();
    seconds(62);
    pitch().playPause();
    expect(pitch().phase).toBe("finished");
    const { visit } = pitch();
    pitch().playPause();
    pitch().next();
    expect(pitch()).toMatchObject({ phase: "finished", beatIndex: 4, visit });
  });
});

describe("after a reload", () => {
  it("is back in the same place with the clock stopped", () => {
    pitch().playPause();
    seconds(41);
    pitch().setWordsHidden(true);
    sleepThenLook(0.5);
    const saved = readSavedPitch();
    pitch().stop();
    usePresentation.setState({ wordsHidden: false });
    expect(readSavedPitch()).toBeNull();

    if (!saved) throw new Error("Nothing was saved");
    pitch().resume(saved);
    expect(useUi.getState().presenting).toBe(true);
    expect(pitch()).toMatchObject({ phase: "paused", beatIndex: 3, wordsHidden: true });
    seconds(30);
    expect(position()).toBe(41_500);
  });

  it("shows the missed call again, because the reload wiped it off the simulator", () => {
    pitch().resume({
      trackId: "cold-call",
      phase: "running",
      positionMs: 20_000,
      wordsHidden: false,
    });
    pitch().playPause();
    expect(runsStarted()).toBe(1);
    expect(position()).toBe(12_500);
  });

  it("does not start over a pitch that had not started or was finished", () => {
    pitch().resume({
      trackId: "cold-call",
      phase: "ready",
      positionMs: 0,
      wordsHidden: false,
    });
    expect(pitch().phase).toBe("ready");
    pitch().resume({
      trackId: "cold-call",
      phase: "overtime",
      positionMs: 63_000,
      wordsHidden: false,
    });
    expect(pitch()).toMatchObject({ phase: "finished", beatIndex: 4, positionMs: 60_000 });
  });

  it.each([
    "nonsense",
    "{}",
    '{"trackId":"radio","phase":"paused","positionMs":1,"wordsHidden":false}',
    '{"trackId":"cold-call","phase":"asleep","positionMs":1,"wordsHidden":false}',
    '{"trackId":"cold-call","phase":"paused","positionMs":-5,"wordsHidden":false}',
    '{"trackId":"cold-call","phase":"paused","positionMs":"9","wordsHidden":false}',
  ])("ignores a saved pitch it does not understand: %s", (value) => {
    storage.set("pulsedesk.present", value);
    expect(readSavedPitch()).toBeNull();
  });
});
