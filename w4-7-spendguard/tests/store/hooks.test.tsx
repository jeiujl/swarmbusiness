// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { INCOMING } from "@/lib/data/incoming";
import { ARRIVAL_INTERVAL_MS, STORAGE_KEY, useConsole, useConsoleSession, useReviewer } from "@/lib/store";
import { freshTab, SEED, state } from "./support";

function Shell() {
  useConsoleSession();
  const reviewer = useReviewer();
  const ready = useConsole((current) => current.ready);
  const arrived = useConsole((current) => current.feed.arrived.length);
  return <p>{`${ready ? "Ready" : "Opening"}, ${reviewer.name}, ${arrived} arrived`}</p>;
}

const open = async () => {
  render(<Shell />);
  await act(async () => {});
};
const passTime = (ms: number) => act(async () => void vi.advanceTimersByTime(ms));

/** What this tab hears when another tab writes to storage. */
const hearFromAnotherTab = (key: string | null) =>
  act(async () => void window.dispatchEvent(new StorageEvent("storage", { key })));

beforeEach(() => {
  vi.useFakeTimers();
  freshTab();
  localStorage.clear();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("useConsoleSession", () => {
  it("restores the stored session after the first render", async () => {
    await open();
    act(() => void state().arriveNext());
    cleanup();
    freshTab();
    const first = render(<Shell />);
    expect(first.container.textContent).toMatch(/^(Opening|Ready), Marisol Vega/);
    await act(async () => {});
    expect(screen.getByText("Ready, Marisol Vega, 1 arrived")).toBeTruthy();
  });

  it("brings in one request at a time while the feed plays, and stops at the end of the script", async () => {
    await open();
    await passTime(ARRIVAL_INTERVAL_MS * 3);
    expect(state().feed.arrived).toHaveLength(0);

    act(() => state().setPlaying(true));
    await passTime(ARRIVAL_INTERVAL_MS - 1);
    expect(state().feed.arrived).toHaveLength(0);
    await passTime(1);
    expect(state().feed.arrived).toHaveLength(1);

    act(() => state().setPlaying(false));
    await passTime(ARRIVAL_INTERVAL_MS * 3);
    expect(state().feed.arrived).toHaveLength(1);

    act(() => state().setPlaying(true));
    await passTime(ARRIVAL_INTERVAL_MS * (INCOMING.length + 5));
    expect(state().feed).toMatchObject({ remaining: 0, playing: false });
  });

  it("waits while the tab is in the background", async () => {
    await open();
    act(() => state().setPlaying(true));
    const hidden = vi.spyOn(document, "hidden", "get").mockReturnValue(true);
    await passTime(ARRIVAL_INTERVAL_MS * 4);
    expect(state().feed.arrived).toHaveLength(0);
    hidden.mockRestore();
    await passTime(ARRIVAL_INTERVAL_MS);
    expect(state().feed.arrived).toHaveLength(1);
  });

  it("follows changes made in another tab, and keeps its own signed-in reviewer", async () => {
    await open();
    act(() => void state().arriveNext());
    const fromAnotherTab = localStorage.getItem(STORAGE_KEY) ?? "";
    act(() => state().resetDemo());
    act(() => void state().switchReviewer("ifeoma-okafor"));
    expect(screen.getByText("Ready, Ifeoma Okafor, 0 arrived")).toBeTruthy();

    localStorage.setItem(STORAGE_KEY, fromAnotherTab);
    await hearFromAnotherTab("something-else");
    expect(state().feed.arrived).toHaveLength(0);
    await hearFromAnotherTab(STORAGE_KEY);
    expect(screen.getByText("Ready, Ifeoma Okafor, 1 arrived")).toBeTruthy();
  });

  it("goes back to the start when another tab clears the storage", async () => {
    await open();
    act(() => void state().arriveNext());
    localStorage.clear();
    await hearFromAnotherTab(null);
    expect(state().data).toBe(SEED);
    expect(state().notice).toBeNull();
  });

  it("stops listening when the console closes", async () => {
    await open();
    act(() => state().setPlaying(true));
    cleanup();
    await passTime(ARRIVAL_INTERVAL_MS * 3);
    expect(state().feed.arrived).toHaveLength(0);
  });
});
