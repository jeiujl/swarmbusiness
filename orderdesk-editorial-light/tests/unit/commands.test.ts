import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  keyLabels,
  listenForShortcuts,
  matchCommands,
  register,
  runCommand,
  type Command,
} from "@/lib/commands";

/**
 * The keyboard, without a browser: just enough of window, document and Element
 * for the listener to work out where a key was pressed.
 */

class FakeElement extends EventTarget {
  constructor(private readonly tag: string) {
    super();
  }
  closest(selector: string) {
    const parts = selector.split(/,\s*(?![^(]*\))/);
    return parts.some((part) => part.split(/[:[]/)[0] === this.tag) ? this : null;
  }
}

let dialogOpen = false;
let stop = () => {};
const cleanups: (() => void)[] = [];

function press(key: string, more: Partial<KeyboardEvent> & { on?: string } = {}) {
  const { on, ...rest } = more;
  const event = new Event("keydown", { cancelable: true });
  Object.assign(event, { key, metaKey: false, ctrlKey: false, altKey: false, shiftKey: false, repeat: false, isComposing: false }, rest);
  if (on) Object.defineProperty(event, "target", { value: new FakeElement(on) });
  window.dispatchEvent(event);
  return event;
}

function bind(command: Partial<Command> & { keys?: string }): ReturnType<typeof vi.fn> {
  const run = vi.fn();
  const id = command.id ?? `test.${cleanups.length}`;
  cleanups.push(register(`layer-${cleanups.length}`, [{ label: id, group: "Test", ...command, id, run }]));
  return run;
}

beforeEach(() => {
  vi.useFakeTimers();
  const target = new EventTarget();
  vi.stubGlobal("Element", FakeElement);
  vi.stubGlobal("window", Object.assign(target, { setTimeout, clearTimeout }));
  vi.stubGlobal("document", { querySelector: () => (dialogOpen ? {} : null) });
  dialogOpen = false;
  stop = listenForShortcuts();
});

afterEach(() => {
  stop();
  cleanups.splice(0).forEach((cleanup) => cleanup());
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("sequences", () => {
  it("runs g then i, and not i by itself", () => {
    const inbox = bind({ keys: "g i" });
    press("i");
    expect(inbox).not.toHaveBeenCalled();
    press("g");
    press("i");
    expect(inbox).toHaveBeenCalledTimes(1);
  });

  it("forgets the first key after a pause", () => {
    const inbox = bind({ keys: "g i" });
    press("g");
    vi.advanceTimersByTime(1000);
    press("i");
    expect(inbox).not.toHaveBeenCalled();
  });

  it("prefers the sequence, then falls back to the single key", () => {
    const approvals = bind({ keys: "g a" });
    const accept = bind({ keys: "a" });
    press("g");
    press("a");
    expect([approvals.mock.calls.length, accept.mock.calls.length]).toEqual([1, 0]);
    press("a");
    expect(accept).toHaveBeenCalledTimes(1);
  });
});

describe("keyboards from elsewhere", () => {
  it("knows a bracket that takes Option or AltGr to type", () => {
    const next = bind({ keys: "]" });
    press("]", { altKey: true });
    press("]", { ctrlKey: true, altKey: true });
    expect(next).toHaveBeenCalledTimes(2);
  });

  it("leaves Alt with a letter or a figure alone", () => {
    const accept = bind({ keys: "a" });
    const first = bind({ keys: "1" });
    press("a", { altKey: true });
    press("1", { altKey: true });
    expect([accept.mock.calls.length, first.mock.calls.length]).toEqual([0, 0]);
  });
});

describe("where the key was pressed", () => {
  it("leaves plain letters alone while someone types, but not shortcuts with Ctrl", () => {
    const letter = bind({ keys: "x" });
    const palette = bind({ keys: "mod+k", whileTyping: true });
    press("x", { on: "textarea" });
    press("x", { on: "input" });
    press("x", { on: "select" });
    expect(letter).not.toHaveBeenCalled();
    press("k", { ctrlKey: true, on: "textarea" });
    press("k", { metaKey: true, on: "input" });
    expect(palette).toHaveBeenCalledTimes(2);
  });

  it("is quiet behind a dialog, except for keys that belong to it", () => {
    dialogOpen = true;
    const behind = bind({ keys: "j" });
    const inDialog = bind({ keys: "n", whileDialog: true });
    press("j");
    press("n");
    expect([behind.mock.calls.length, inDialog.mock.calls.length]).toEqual([0, 1]);
  });

  it("lets Enter press the button that has focus", () => {
    const open = bind({ keys: "enter" });
    const event = press("Enter", { on: "button" });
    expect(open).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
    press("Enter");
    expect(open).toHaveBeenCalledTimes(1);
  });
});

describe("one press, one action", () => {
  it("repeats movement while a key is held, and nothing else", () => {
    const next = bind({ keys: "j", also: ["arrowdown"] });
    const accept = bind({ keys: "a" });
    for (const repeat of [false, true, true]) {
      press("j", { repeat });
      press("ArrowDown", { repeat });
      press("a", { repeat });
    }
    expect(next).toHaveBeenCalledTimes(6);
    expect(accept).toHaveBeenCalledTimes(1);
  });

  it("gives a key to the screen that registered it last", () => {
    const shell = bind({ keys: "n" });
    const screen = bind({ keys: "n" });
    press("n");
    expect([shell.mock.calls.length, screen.mock.calls.length]).toEqual([0, 1]);
  });

  it("swallows the key of a disabled command without running it", () => {
    const approve = bind({ keys: "mod+enter", disabled: "Two lines need a look first" });
    expect(press("Enter", { ctrlKey: true }).defaultPrevented).toBe(true);
    expect(approve).not.toHaveBeenCalled();
  });

  it("reads shifted letters and punctuation the way they are written down", () => {
    const pitch = bind({ keys: "shift+p" });
    const sheet = bind({ keys: "?" });
    press("P", { shiftKey: true });
    press("?", { shiftKey: true });
    expect([pitch.mock.calls.length, sheet.mock.calls.length]).toEqual([1, 1]);
  });
});

describe("running by id", () => {
  it("runs what is there, and says when it is not", () => {
    const run = bind({ id: "order.approve" });
    expect(runCommand("order.approve")).toBe(true);
    expect(run).toHaveBeenCalledTimes(1);
    expect(runCommand("order.unknown")).toBe(false);
  });

  it("does not run a disabled one", () => {
    const run = bind({ id: "order.approve", disabled: "Nothing to approve" });
    expect(runCommand("order.approve")).toBe(false);
    expect(run).not.toHaveBeenCalled();
  });
});

describe("finding a command by its words", () => {
  const command = (id: string, label: string, more: Partial<Command> = {}): Command => ({
    id,
    label,
    group: "Go to",
    run: () => {},
    ...more,
  });
  const all = [
    command("inbox", "Inbox", { keywords: ["requests", "queue"] }),
    command("approvals", "Approvals"),
    command("approve", "Approve order", { group: "This order", disabled: "Line 2 needs a look" }),
    command("dale", "Switch to Dale Brandt", { group: "Signed in as" }),
  ];
  const found = (query: string) => matchCommands(all, query).map((c) => c.id);

  it("goes by the start of any word, in any order", () => {
    expect(found("dale sw")).toEqual(["dale"]);
    expect(found("queue")).toEqual(["inbox"]);
    expect(found("go in")).toEqual(["inbox"]);
    expect(found("xyz")).toEqual([]);
  });

  it("lists everything for nothing, and what cannot run last", () => {
    expect(found("")).toEqual(["inbox", "approvals", "approve", "dale"]);
    expect(found("appro")).toEqual(["approvals", "approve"]);
  });
});

describe("printing keys", () => {
  it("uses the names on the person's own keyboard", () => {
    expect(keyLabels("mod+enter", false)).toEqual([["Ctrl", "Enter"]]);
    expect(keyLabels("mod+enter", true)).toEqual([["\u2318", "Enter"]]);
    expect(keyLabels("g i", false)).toEqual([["G"], ["I"]]);
    expect(keyLabels("shift+arrowdown", false)).toEqual([["Shift", "Down"]]);
  });
});
