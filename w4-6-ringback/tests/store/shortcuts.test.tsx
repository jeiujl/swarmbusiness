// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Keys } from "@/components/ui/keys";
import type { Shortcut } from "@/lib/shortcuts";
import { setSingleKeys, useActiveShortcuts, useShortcuts } from "@/store/shortcuts";

const ran = vi.fn();

const shortcut = (keys: string, over: Partial<Shortcut> = {}): Shortcut => ({
  keys,
  label: `Do ${keys}`,
  group: "Test",
  run: () => ran(keys),
  ...over,
});

function Offer({ list }: { list: readonly Shortcut[] }) {
  useShortcuts(list);
  return null;
}

function List() {
  return (
    <ul>
      {useActiveShortcuts().map(({ keys, label }) => (
        <li key={keys}>{label}</li>
      ))}
    </ul>
  );
}

const press = (key: string, target: Element = document.body, held = {}) =>
  fireEvent.keyDown(target, { key, ...held });

beforeEach(() => {
  vi.useFakeTimers();
  ran.mockClear();
  localStorage.clear();
  setSingleKeys(true);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("a shortcut", () => {
  it("runs while whoever offered it is on screen", () => {
    const { unmount } = render(<Offer list={[shortcut("mod+k"), shortcut("?")]} />);
    // False means the browser was told to leave the key alone.
    expect(press("k", document.body, { ctrlKey: true })).toBe(false);
    press("?");
    expect(ran.mock.calls.flat()).toEqual(["mod+k", "?"]);
    unmount();
    expect(press("?")).toBe(true);
    expect(ran).toHaveBeenCalledTimes(2);
  });

  it("acts on what is on screen now", () => {
    const { rerender } = render(<Offer list={[shortcut("n", { run: () => ran("old") })]} />);
    rerender(<Offer list={[shortcut("n", { run: () => ran("new") })]} />);
    press("n");
    expect(ran.mock.calls).toEqual([["new"]]);
  });

  it("belongs to whoever came last, and goes back afterwards", () => {
    render(<Offer list={[shortcut("right", { run: () => ran("list") })]} />);
    const top = render(<Offer list={[shortcut("right", { run: () => ran("presenter") })]} />);
    press("ArrowRight");
    top.unmount();
    press("ArrowRight");
    expect(ran.mock.calls.flat()).toEqual(["presenter", "list"]);
  });

  it("runs once however long the key is held, unless it is meant to go on", () => {
    render(<Offer list={[shortcut("s"), shortcut("j", { repeats: true })]} />);
    for (const key of ["s", "j"]) {
      press(key);
      press(key, document.body, { repeat: true });
      press(key, document.body, { repeat: true });
    }
    expect(ran.mock.calls.flat()).toEqual(["s", "j", "j", "j"]);
  });
});

describe("one key after the other", () => {
  beforeEach(() => {
    render(<Offer list={[shortcut("g b"), shortcut("b"), shortcut("x")]} />);
  });

  it("works in time", () => {
    press("g");
    press("b");
    expect(ran.mock.calls.flat()).toEqual(["g b"]);
  });

  it("is forgotten after a moment", () => {
    press("g");
    vi.advanceTimersByTime(1500);
    press("b");
    expect(ran.mock.calls.flat()).toEqual(["b"]);
  });

  it("never does what the second key does by itself", () => {
    press("g");
    press("x");
    expect(ran).not.toHaveBeenCalled();
    press("x");
    expect(ran.mock.calls.flat()).toEqual(["x"]);
  });
});

describe("keys that belong to something else", () => {
  const list = ["n", "space", "right", "mod+k", "?"].map((keys) => shortcut(keys));

  it("leaves typing alone, but not Control K", () => {
    render(<Offer list={list} />);
    render(<input aria-label="Search" />);
    const field = screen.getByLabelText("Search");
    for (const key of ["n", " ", "ArrowRight", "?"]) press(key, field);
    expect(ran).not.toHaveBeenCalled();
    press("k", field, { ctrlKey: true });
    expect(ran).toHaveBeenCalledWith("mod+k");
  });

  it("lets Space press the button that has the focus", () => {
    render(<Offer list={list} />);
    render(<button type="button">Save</button>);
    const button = screen.getByRole("button", { name: "Save" });
    expect(press(" ", button)).toBe(true);
    expect(ran).not.toHaveBeenCalled();
    press("n", button);
    expect(ran).toHaveBeenCalledWith("n");
  });

  it("leaves the arrows to a set of choices and takes the letters", () => {
    render(<Offer list={list} />);
    render(<input type="radio" aria-label="30 days" />);
    const choice = screen.getByLabelText("30 days");
    press("ArrowRight", choice);
    expect(ran).not.toHaveBeenCalled();
    press("n", choice);
    expect(ran).toHaveBeenCalledWith("n");
  });

  it("waits behind an open dialog, unless it says otherwise", () => {
    render(<Offer list={[shortcut("n"), shortcut("mod+k", { inDialogs: true })]} />);
    render(<dialog open>Reset the demo?</dialog>);
    press("n");
    press("k", document.body, { ctrlKey: true });
    expect(ran.mock.calls.flat()).toEqual(["mod+k"]);
  });

  it("respects a key that something has dealt with already", () => {
    render(<Offer list={list} />);
    render(<div data-testid="own" onKeyDown={(event) => event.preventDefault()} />);
    press("n", screen.getByTestId("own"));
    expect(ran).not.toHaveBeenCalled();
  });
});

describe("the switch for single keys", () => {
  it("turns off everything a stray key could set off, and is remembered", () => {
    render(<Offer list={[shortcut("n"), shortcut("g b"), shortcut("mod+k"), shortcut("esc")]} />);
    setSingleKeys(false);
    for (const key of ["n", "g", "b", "Escape"]) press(key);
    press("k", document.body, { ctrlKey: true });
    expect(ran.mock.calls.flat()).toEqual(["esc", "mod+k"]);
    expect(localStorage.getItem("ringback:single-keys")).toBe("off");
  });
});

describe("the list", () => {
  it("always says what works right now", () => {
    render(<List />);
    const items = () => screen.queryAllByRole("listitem").map(({ textContent }) => textContent);
    expect(items()).toEqual([]);
    const board = render(<Offer list={[shortcut("n"), shortcut("1")]} />);
    expect(items()).toEqual(["Do n", "Do 1"]);
    board.unmount();
    expect(items()).toEqual([]);
  });

  it("draws the caps and reads them out", () => {
    render(<Keys keys="g b" />);
    expect(screen.getByText("G then B")).toBeTruthy();
    expect(screen.getByText("G", { selector: "kbd" })).toBeTruthy();
  });
});
