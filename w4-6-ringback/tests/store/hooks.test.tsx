// @vitest-environment jsdom
import { act, cleanup, render, renderHook } from "@testing-library/react";
import { StrictMode, useLayoutEffect } from "react";
import { hydrateRoot, type Root } from "react-dom/client";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_CLOCK } from "@/lib/demo-day";
import { at } from "@/lib/time";
import { finishedRun, NORTHLINE, openTab, type Tab, WEDNESDAY } from "./tab";

let tab: Tab;
/** React reports loops, mismatches and unstable snapshots here rather than by throwing. */
let complaints: unknown[][];

beforeEach(async () => {
  window.localStorage.clear();
  complaints = [];
  vi.spyOn(console, "error").mockImplementation((...args: unknown[]) => complaints.push(args));
  tab = await openTab();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("what hooks hand back", () => {
  it("is the same object until something changes", () => {
    const { result, rerender } = renderHook(() => ({
      calls: tab.useCalls(),
      jobs: tab.useJobs(),
      settings: tab.useSettings(),
      shop: tab.useActiveShop(),
      shops: tab.useShops(),
    }));
    const first = result.current;
    rerender();
    for (const key of Object.keys(first) as (keyof typeof first)[]) {
      expect(result.current[key], key).toBe(first[key]);
    }

    act(() => tab.updateJob("NL-4130", { note: "Side gate sticks" }));
    expect(result.current.jobs).not.toBe(first.jobs);
    expect(result.current.jobs[0]?.note).toBe("Side gate sticks");
    expect(result.current.settings).toBe(first.settings);

    const edited = result.current;
    act(() => tab.updateSettings("northline", { serviceAreas: ["Leaside"] }));
    expect(result.current.settings.serviceAreas).toEqual(["Leaside"]);
    expect(result.current.calls).not.toBe(edited.calls);
    expect(complaints).toEqual([]);
  });

  it("follows the shop on screen, and remembers the one before", () => {
    const { result } = renderHook(() => ({ shop: tab.useActiveShop(), calls: tab.useCalls() }));
    const northline = result.current.calls;
    act(() => tab.setActiveShop("summit"));
    expect(result.current.shop.id).toBe("summit");
    expect(result.current.calls.every(({ shopId }) => shopId === "summit")).toBe(true);
    act(() => tab.setActiveShop("northline"));
    expect(result.current.calls).toBe(northline);
  });

  it("matches what is read outside React", () => {
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    const { result } = renderHook(() => ({
      calls: tab.useCalls(),
      jobs: tab.useJobs(),
      settings: tab.useSettings(),
      day: tab.useDemoDay(),
    }));
    expect(result.current.calls).toBe(tab.getActivity("northline").calls);
    expect(result.current.jobs).toBe(tab.getActivity("northline").jobs);
    expect(result.current.settings).toBe(tab.getSettings("northline"));
    expect(result.current.day).toBe(tab.demoDay());
  });

  it("draws once per change, and only where it is used", () => {
    const drawn = { board: 0, clock: 0 };
    const Board = () => {
      const jobs = tab.useJobs();
      const settings = tab.useSettings();
      useLayoutEffect(() => {
        drawn.board += 1;
      });
      return jobs.length + settings.serviceAreas.length;
    };
    const Clock = () => {
      const now = tab.useDemoNow();
      useLayoutEffect(() => {
        drawn.clock += 1;
      });
      return now;
    };
    render(
      <>
        <Board />
        <Clock />
      </>,
    );
    expect(drawn).toEqual({ board: 1, clock: 1 });
    for (let second = 10; second < 30; second += 1) {
      act(() => tab.setClock(at(WEDNESDAY, `19:42:${second}`)));
    }
    expect(drawn).toEqual({ board: 1, clock: 21 });
    act(() => tab.updateJob("NL-4130", { status: "lost" }));
    expect(drawn).toEqual({ board: 2, clock: 21 });
    expect(complaints).toEqual([]);
  });
});

describe("the clock on the wall", () => {
  it("rests at 7:42 PM, follows the call, and goes back", () => {
    const { result } = renderHook(() => tab.useDemoNow());
    const resting = at(WEDNESDAY, DEMO_CLOCK);
    expect(result.current).toBe(resting);
    for (const goBack of [
      () => tab.setClock(null),
      () => tab.setActiveShop("summit"),
      () => tab.resetActivity(),
      () => tab.resetDemo(),
    ]) {
      act(() => tab.setClock(at(WEDNESDAY, "19:44:30")));
      expect(result.current).toBe(at(WEDNESDAY, "19:44:30"));
      act(goBack);
      expect(result.current).toBe(resting);
    }
  });

  it("is never written to storage, though it changes several times a second", () => {
    const save = vi.spyOn(Storage.prototype, "setItem");
    for (let second = 10; second < 60; second += 1) {
      tab.setClock(at(WEDNESDAY, `19:43:${second}`));
    }
    expect(save).not.toHaveBeenCalled();
    tab.setActiveShop("summit");
    expect(save).toHaveBeenCalledTimes(1);
  });
});

describe("a page drawn on the server", () => {
  let root: Root | undefined;
  afterEach(() => {
    act(() => root?.unmount());
    root = undefined;
  });

  /** Reads everything, before and after the browser takes over. */
  const seen: string[] = [];
  function Page() {
    const ready = tab.useHydrated();
    const shop = tab.useActiveShop();
    const calls = tab.useCalls();
    const jobs = tab.useJobs();
    const settings = tab.useSettings();
    const text = `${ready ? "ready" : "loading"} ${shop.id} ${calls.length} ${jobs.length} ${settings.serviceAreas.length}`;
    useLayoutEffect(() => {
      seen.push(text);
    });
    return <p>{text}</p>;
  }

  it("matches the browser’s first draw, then shows what was saved", async () => {
    tab.setActiveShop("summit");
    tab.updateSettings("summit", { serviceAreas: ["Bowness"] });
    tab.recordRun(finishedRun(tab, NORTHLINE, "burst-pipe"));
    tab = await openTab();

    const factory = tab.getDefaultSettings("northline").serviceAreas.length;
    const html = renderToString(<Page />);
    expect(html).toBe(`<p>loading northline 128 46 ${factory}</p>`);

    const box = document.createElement("div");
    box.innerHTML = html;
    seen.length = 0;
    const mismatches: unknown[] = [];
    act(() => {
      root = hydrateRoot(
        box,
        <StrictMode>
          <Page />
        </StrictMode>,
        { onRecoverableError: (error) => mismatches.push(error) },
      );
    });
    expect(mismatches).toEqual([]);
    expect(complaints).toEqual([]);
    // Everything saved arrives in one step, without a flash of the wrong shop marked as ready.
    expect(box.textContent).toBe("ready summit 104 37 1");
    expect(seen.filter((text) => text.startsWith("ready northline"))).toEqual([]);
  });
});
