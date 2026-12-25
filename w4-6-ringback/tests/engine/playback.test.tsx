// @vitest-environment jsdom
import { act, cleanup, render } from "@testing-library/react";
import { Profiler, StrictMode, useLayoutEffect, type ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearRun,
  getPlayheadMs,
  pauseRun,
  PlaybackDriver,
  restartRun,
  resumeRun,
  seek,
  setSpeed,
  skipToEnd,
  startRun,
  togglePlayback,
  usePlayback,
  usePlaybackFrame,
  type PlaybackState,
} from "@/features/simulator/playback";
import { scenariosFor } from "@/data/scenarios";
import { SHOPS } from "@/data/shops";
import { DEMO_CLOCK } from "@/lib/demo-day";
import * as store from "@/store";
import { getActivity, getSettings, resetDemo, setActiveShop, updateSettings } from "@/store";

vi.mock("@/store", async (importOriginal) => {
  const actual = await importOriginal<typeof store>();
  return { ...actual, recordRun: vi.fn(actual.recordRun), setClock: vi.fn(actual.setClock) };
});
const recordRun = vi.mocked(store.recordRun);
const setClock = vi.mocked(store.setClock);

/** What the page shows once React has drawn it, and how often each part was drawn. */
let deck: PlaybackState;
let wallClock: string;
const renders = { deck: 0, status: 0, messages: 0, counter: 0 };

function Deck() {
  const state = usePlayback();
  useLayoutEffect(() => {
    deck = state;
  });
  return null;
}
function WallClock() {
  const now = store.useDemoNow();
  useLayoutEffect(() => {
    wallClock = now;
  });
  return null;
}
function StatusOnly() {
  return usePlayback((state) => state.status);
}
function ThreadOnly() {
  // The list itself, not its length: a new copy on every tick would show up here.
  usePlaybackFrame((frame) => frame?.messages);
  return null;
}
function CounterOnly() {
  return usePlaybackFrame((frame) => frame?.textBackSec);
}

function Counted({ part, children }: { part: keyof typeof renders; children: ReactNode }) {
  return (
    <Profiler id={part} onRender={() => void (renders[part] += 1)}>
      {children}
    </Profiler>
  );
}

function mount(wrap: (children: ReactNode) => ReactNode = (children) => children) {
  return render(
    wrap(
      <>
        <PlaybackDriver />
        <WallClock />
        <Counted part="deck">
          <Deck />
        </Counted>
        <Counted part="status">
          <StatusOnly />
        </Counted>
        <Counted part="messages">
          <ThreadOnly />
        </Counted>
        <Counted part="counter">
          <CounterOnly />
        </Counted>
      </>,
    ),
  );
}

const FRAME_MS = 16;

/**
 * Lets the browser run for a while, one animation frame at a time. React gets to render between two
 * frames, as it would on a real page. One big step would hide every render but the last.
 */
function pass(ms: number) {
  const until = Date.now() + ms;
  while (Date.now() + FRAME_MS <= until) act(() => vi.advanceTimersByTime(FRAME_MS));
  act(() => vi.advanceTimersByTime(until - Date.now()));
}

/** A frozen tab: the clock moves on, but no frame is drawn. */
const freeze = (ms: number) => act(() => vi.setSystemTime(Date.now() + ms));

const simulated = () =>
  getActivity(store.getActiveShop().id).jobs.filter((job) => job.source === "simulated");

beforeEach(() => {
  vi.useFakeTimers();
  recordRun.mockClear();
  setClock.mockClear();
  Object.assign(renders, { deck: 0, status: 0, messages: 0, counter: 0 });
});

afterEach(() => {
  act(() => {
    clearRun();
    setSpeed(1);
    setActiveShop("northline");
    resetDemo();
  });
  cleanup();
  vi.useRealTimers();
});

describe("starting a run", () => {
  it("knows the scenarios of the shop on screen and nothing else", () => {
    mount();
    expect(deck).toMatchObject({ status: "idle", run: null, frame: null, scenarioId: null });
    act(() => {
      expect(startRun("not-a-scenario")).toBe(false);
      expect(startRun("no-heat")).toBe(false);
    });
    expect(deck.status).toBe("idle");
    act(() => {
      expect(startRun("burst-pipe")).toBe(true);
    });
    expect(deck).toMatchObject({ status: "playing", scenarioId: "burst-pipe", playheadMs: 0 });
    expect(deck.frame?.phase).toBe("ringing");
  });

  it("plays against the Settings of the moment", () => {
    mount();
    act(() => {
      updateSettings("northline", { emergencyKeywords: [] });
      startRun("burst-pipe");
      skipToEnd();
    });
    expect(deck.run?.job?.urgency).toBe("same_day");
  });

  it("does nothing when there is nothing to do", () => {
    mount();
    act(() => {
      pauseRun();
      resumeRun();
      togglePlayback();
      skipToEnd();
      seek(5000);
      clearRun();
      expect(restartRun()).toBe(false);
    });
    expect(deck.status).toBe("idle");
    expect(recordRun).not.toHaveBeenCalled();
    expect(setClock).not.toHaveBeenCalled();
  });
});

describe("playing", () => {
  it("runs the text-back wait in real time", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(3100);
    expect(deck.frame?.phase).toBe("texting");
    pass(4000);
    expect(deck.frame?.textBackSec).toBeCloseTo(4.1, 0);
    expect(deck.frame?.lamps.texted).toBeUndefined();
    pass(4000);
    expect(deck.frame).toMatchObject({ phase: "talking", textBackSec: 8 });
  });

  it("files the call and the job once, at the end", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    const total = deck.run?.totalMs ?? 0;
    pass(total - 500);
    expect(deck.status).toBe("playing");
    expect(recordRun).not.toHaveBeenCalled();
    pass(1500);
    expect(deck).toMatchObject({ status: "done", playheadMs: total });
    expect(deck.landedJobId).toBe(deck.run?.job?.id);
    expect(recordRun).toHaveBeenCalledOnce();
    expect(simulated().map((job) => job.id)).toEqual([deck.landedJobId]);
    pass(5000);
    expect(recordRun).toHaveBeenCalledOnce();
  });

  it("files nothing twice under strict mode", () => {
    mount((children) => <StrictMode>{children}</StrictMode>);
    act(() => void startRun("burst-pipe"));
    const total = deck.run?.totalMs ?? 0;
    // A doubled driver would get there in half the time.
    pass(total * 0.75);
    expect(deck.status).toBe("playing");
    pass(total * 0.3);
    expect(deck.status).toBe("done");
    expect(recordRun).toHaveBeenCalledOnce();
    expect(simulated()).toHaveLength(1);
  });

  it("goes at the pace it is told to", () => {
    mount();
    act(() => {
      setSpeed(4);
      startRun("burst-pipe");
    });
    const total = deck.run?.totalMs ?? 0;
    pass(total / 4 - 500);
    expect(deck.status).toBe("playing");
    pass(1000);
    expect(deck.status).toBe("done");
    act(() => void startRun("only-toilet"));
    expect(deck.speed).toBe(4);
  });

  it("changes pace halfway without jumping", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(12_000);
    const before = getPlayheadMs();
    act(() => setSpeed(2));
    expect(getPlayheadMs()).toBe(before);
    pass(1000);
    expect(getPlayheadMs() - before).toBeGreaterThan(1900);
    expect(getPlayheadMs() - before).toBeLessThan(2100);
  });

  it("waits while the tab is in the background", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(12_000);
    const before = getPlayheadMs();
    freeze(10 * 60_000);
    pass(16);
    expect(getPlayheadMs() - before).toBeLessThanOrEqual(250);
    expect(deck.status).toBe("playing");
    expect(recordRun).not.toHaveBeenCalled();
  });
});

describe("the controls", () => {
  it("pauses, waits and carries on from the same spot", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(6000);
    act(() => togglePlayback());
    expect(deck.status).toBe("paused");
    const at = deck.playheadMs;
    expect(at).toBe(getPlayheadMs());
    pass(20_000);
    expect(getPlayheadMs()).toBe(at);
    act(() => togglePlayback());
    pass(1000);
    expect(deck.status).toBe("playing");
    expect(getPlayheadMs() - at).toBeLessThanOrEqual(1000);
    expect(getPlayheadMs() - at).toBeGreaterThan(900);
  });

  it("skips to the end and files the result once, however often it is pressed", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(2000);
    act(() => {
      skipToEnd();
      skipToEnd();
    });
    act(() => skipToEnd());
    expect(deck).toMatchObject({ status: "done" });
    expect(deck.frame?.finished).toBe(true);
    expect(recordRun).toHaveBeenCalledOnce();
  });

  it("skips from a paused run too", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(2000);
    act(() => pauseRun());
    act(() => skipToEnd());
    expect(deck.status).toBe("done");
    expect(recordRun).toHaveBeenCalledOnce();
  });

  it("goes back without unfiling or filing again", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    act(() => skipToEnd());
    const landed = deck.landedJobId;
    act(() => seek(5000));
    expect(deck).toMatchObject({ status: "paused", playheadMs: 5000, landedJobId: landed });
    expect(deck.frame).toMatchObject({ phase: "texting", textBackSec: 2 });
    act(() => resumeRun());
    pass(deck.run?.totalMs ?? 0);
    expect(deck.status).toBe("done");
    expect(recordRun).toHaveBeenCalledOnce();
  });

  it("does not choke on a position that makes no sense", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    act(() => seek(-50));
    expect(deck.playheadMs).toBe(0);
    act(() => seek(Number.NaN));
    expect(deck.playheadMs).toBe(0);
    pass(4000);
    expect(deck.frame?.phase).toBe("texting");
  });

  it("plays again under the same job number, leaving one ticket", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    act(() => skipToEnd());
    const landed = deck.landedJobId;
    act(() => togglePlayback());
    expect(deck).toMatchObject({ status: "playing", playheadMs: 0, landedJobId: null });
    // The board waits for the new result instead of giving the ending away.
    expect(simulated()).toEqual([]);
    act(() => skipToEnd());
    expect(deck.landedJobId).toBe(landed);
    expect(recordRun).toHaveBeenCalledTimes(2);
    expect(simulated()).toHaveLength(1);
  });

  it("keeps a call’s job number when others have been filed since", () => {
    mount();
    const play = (scenarioId: string) => {
      act(() => void startRun(scenarioId));
      act(() => skipToEnd());
      return deck.landedJobId;
    };
    const first = play("burst-pipe");
    const second = play("only-toilet");
    expect(second).not.toBe(first);
    expect(play("burst-pipe")).toBe(first);
    expect(
      simulated()
        .map((job) => job.id)
        .toSorted(),
    ).toEqual([first, second].toSorted());
  });

  it("drops a run that was still going when another one starts", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(8000);
    act(() => void startRun("only-toilet"));
    expect(deck).toMatchObject({ scenarioId: "only-toilet", playheadMs: 0 });
    act(() => skipToEnd());
    expect(recordRun).toHaveBeenCalledOnce();
    expect(simulated().map((job) => job.customer)).toEqual(["Tariq"]);
  });

  it("lands no job for a call that never was one", () => {
    mount();
    act(() => void startRun("wrong-number"));
    act(() => skipToEnd());
    expect(deck).toMatchObject({ status: "done", landedJobId: null });
    expect(recordRun).toHaveBeenCalledOnce();
    expect(simulated()).toEqual([]);
  });
});

describe("the clock on the wall", () => {
  it("follows the caller and goes back to rest when the run is cleared", () => {
    mount();
    const rest = wallClock;
    expect(rest).toMatch(new RegExp(`${DEMO_CLOCK}$`));
    act(() => void startRun("burst-pipe"));
    expect(wallClock).toMatch(/19:41:46$/);
    pass(8000);
    expect(wallClock).toMatch(/19:42:1[45]$/);
    act(() => skipToEnd());
    expect(wallClock).toBe(deck.run?.events.at(-1)?.at);
    act(() => clearRun());
    expect(wallClock).toBe(rest);
    expect(deck).toMatchObject({ status: "idle", run: null, frame: null });
  });

  it("is only set when the time changes", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    act(() => skipToEnd());
    setClock.mockClear();
    act(() => void startRun("burst-pipe"));
    pass(deck.run?.totalMs ?? 0);
    pass(500);
    const times = setClock.mock.calls.map(([value]) => value);
    expect(times).toEqual([...new Set(times)]);
    expect(times.length).toBeLessThan(45);
  });
});

describe("when the ground moves", () => {
  it("clears the run when the shop changes, and files nothing", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(12_000);
    act(() => setActiveShop("summit"));
    expect(deck).toMatchObject({ status: "idle", run: null });
    expect(wallClock).toMatch(new RegExp(`${DEMO_CLOCK}$`));
    pass(60_000);
    expect(recordRun).not.toHaveBeenCalled();
    act(() => void startRun("no-heat"));
    act(() => void startRun("no-cooling"));
    expect(deck.run?.shopId).toBe("summit");
  });

  it("clears a finished run when the shop changes", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    act(() => skipToEnd());
    act(() => setActiveShop("redcedar"));
    expect(deck.status).toBe("idle");
  });

  it.each([
    ["while it plays", () => pass(9000)],
    ["while it is paused", () => (pass(9000), act(() => pauseRun()))],
    ["after it finished", () => act(() => skipToEnd())],
  ])("clears the run when the demo is reset %s", (_, prepare) => {
    mount();
    act(() => void startRun("burst-pipe"));
    prepare();
    act(() => resetDemo());
    expect(deck).toMatchObject({ status: "idle", run: null });
    expect(simulated()).toEqual([]);
  });

  it("keeps going while Settings are edited", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    pass(9000);
    act(() => updateSettings("northline", { serviceAreas: [] }));
    expect(deck.status).toBe("playing");
    act(() => skipToEnd());
    expect(deck.run?.job?.status).toBe("booked");
    act(() => void restartRun());
    act(() => skipToEnd());
    expect(getSettings("northline").serviceAreas).toEqual([]);
    expect(deck.run?.job?.status).toBe("lost");
  });

  it("carries on after the driver is taken down and put back", () => {
    const { unmount } = mount();
    act(() => void startRun("burst-pipe"));
    pass(5000);
    unmount();
    const at = getPlayheadMs();
    pass(5000);
    expect(getPlayheadMs()).toBe(at);
    mount();
    pass(1000);
    expect(deck.status).toBe("playing");
    expect(getPlayheadMs() - at).toBeGreaterThan(900);
    expect(getPlayheadMs() - at).toBeLessThanOrEqual(1300);
  });
});

describe("after a reload", () => {
  // The store checks everything it reads back and drops what does not fit, so a run with one field out
  // of place would vanish from the board on the next visit.
  it.each(SHOPS.map((shop) => [shop.name, shop] as const))(
    "%s still has every call and every ticket",
    async (_, shop) => {
      mount();
      act(() => setActiveShop(shop.id));
      const scenarios = scenariosFor(shop, store.demoDay());
      for (const { id } of scenarios) act(() => void (startRun(id), skipToEnd()));
      const { calls, jobs } = getActivity(shop.id);
      expect(calls.filter((call) => call.source === "simulated")).toHaveLength(scenarios.length);

      vi.resetModules();
      const reopened = await vi.importActual<typeof store>("@/store");
      expect(reopened.getActivity).not.toBe(getActivity);
      expect(reopened.getActivity(shop.id)).toEqual({ calls, jobs });
    },
  );
});

describe("how often the page is made to look", () => {
  it("is ten times a second at most while texting, then once per change", () => {
    mount();
    act(() => void startRun("burst-pipe"));
    const count = (ms: number) => {
      const before = { ...renders };
      pass(ms);
      return {
        deck: renders.deck - before.deck,
        status: renders.status - before.status,
        messages: renders.messages - before.messages,
        counter: renders.counter - before.counter,
      };
    };
    pass(3050);
    const texting = count(5000);
    expect(texting.deck).toBeLessThanOrEqual(52);
    expect(texting.counter).toBeLessThanOrEqual(52);
    expect(texting.counter).toBeGreaterThan(45);
    expect(texting.status).toBe(0);
    expect(texting.messages).toBe(0);

    pass(4000);
    const heard = deck.frame?.messages.length ?? 0;
    const talking = count(20_000);
    expect(talking.messages).toBe((deck.frame?.messages.length ?? 0) - heard);
    expect(talking.messages).toBeGreaterThan(5);
    expect(talking.counter).toBe(0);
    expect(talking.status).toBe(0);
    // Two changes for a text (dots, then the text itself) plus the odd judgement.
    expect(talking.deck).toBeLessThan(40);
  });

  it("does not speed the counter’s redraws up along with the run", () => {
    mount();
    act(() => {
      setSpeed(4);
      startRun("burst-pipe");
    });
    pass(800);
    const before = renders.counter;
    pass(1000);
    expect(deck.frame?.phase).toBe("texting");
    expect(renders.counter - before).toBeLessThanOrEqual(11);
  });
});
