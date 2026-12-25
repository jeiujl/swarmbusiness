// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { dismissToast, toast, Toaster } from "@/components/ui/toast";

function say(...args: Parameters<typeof toast>): number {
  let id = 0;
  act(() => {
    id = toast(...args);
  });
  return id;
}
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  // Notes live outside React, so let every one of them run out before the next test.
  act(() => vi.runAllTimers());
  cleanup();
  vi.useRealTimers();
});

describe("toast", () => {
  it("speaks through a polite live region that was there first", () => {
    render(<Toaster />);
    const region = screen.getByRole("status");
    expect(region.getAttribute("aria-live")).toBe("polite");
    say("Message copied");
    expect(region.textContent).toContain("Message copied");
  });

  it("clears itself, and stays longer when there is something to press", () => {
    render(<Toaster />);
    say("Message copied");
    say("NL-4128 moved to Booked", { undo: () => {} });
    wait(5000);
    expect(screen.queryByText("Message copied")).toBeNull();
    expect(screen.getByText("NL-4128 moved to Booked")).toBeTruthy();
    wait(5000);
    expect(screen.queryByText("NL-4128 moved to Booked")).toBeNull();
  });

  it("runs Undo once and takes the note away", () => {
    const undo = vi.fn();
    render(<Toaster />);
    say("NL-4128 moved to Booked", { undo });
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(undo).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("NL-4128 moved to Booked")).toBeNull();
  });

  it("restarts a repeated note instead of stacking it", () => {
    render(<Toaster />);
    say("Message copied");
    wait(4000);
    say("Message copied");
    expect(screen.getAllByText("Message copied")).toHaveLength(1);
    wait(4000);
    expect(screen.getByText("Message copied")).toBeTruthy();
  });

  it("never shows more than three", () => {
    render(<Toaster />);
    for (const id of ["NL-4124", "NL-4126", "NL-4128", "NL-4129"]) say(`${id} moved to Lost`);
    expect(screen.getAllByText(/moved to Lost/).map((note) => note.textContent)).toEqual([
      "NL-4126 moved to Lost",
      "NL-4128 moved to Lost",
      "NL-4129 moved to Lost",
    ]);
  });

  it("waits while somebody is pointing at it", () => {
    render(<Toaster />);
    say("Price saved");
    const note = screen.getByText("Price saved").parentElement!;
    fireEvent.pointerEnter(note);
    wait(60_000);
    expect(screen.getByText("Price saved")).toBeTruthy();
    fireEvent.pointerLeave(note);
    wait(5000);
    expect(screen.queryByText("Price saved")).toBeNull();
  });

  it("can be dismissed by hand or by id", () => {
    render(<Toaster />);
    say("Price saved");
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    expect(screen.queryByText("Price saved")).toBeNull();
    const id = say("Link copied");
    act(() => dismissToast(id));
    expect(screen.queryByText("Link copied")).toBeNull();
  });

  it("moves into the newest outlet, so an open dialog shows it once", () => {
    const page = render(<Toaster className="page" />);
    const dialog = render(<Toaster className="dialog" />);
    say("Address copied");
    expect(screen.getAllByText("Address copied")).toHaveLength(1);
    expect(dialog.container.textContent).toContain("Address copied");
    dialog.unmount();
    expect(page.container.textContent).toContain("Address copied");
  });
});
