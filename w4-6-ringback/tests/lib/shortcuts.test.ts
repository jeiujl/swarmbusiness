import { describe, expect, it } from "vitest";
import { ariaKeys, isSingleKey, keyCaps, pressed, spokenKeys, type Press } from "@/lib/shortcuts";

const press = (key: string, held: Partial<Press> = {}): Press => ({
  key,
  code: /^[a-z]$/i.test(key) ? `Key${key.toUpperCase()}` : "",
  metaKey: false,
  ctrlKey: false,
  altKey: false,
  shiftKey: false,
  ...held,
});

describe("what was pressed", () => {
  it("is Command on a Mac and Control everywhere else", () => {
    expect(pressed(press("k", { metaKey: true }), true)).toBe("mod+k");
    expect(pressed(press("k", { ctrlKey: true }), false)).toBe("mod+k");
    // Control K in a Mac text field deletes to the end of the line.
    expect(pressed(press("k", { ctrlKey: true }), true)).toBeNull();
    expect(pressed(press("k", { metaKey: true }), false)).toBeNull();
  });

  it("counts Shift beside a letter or a named key, and not where it types a sign", () => {
    expect(pressed(press("?", { shiftKey: true }), false)).toBe("?");
    expect(pressed(press("B", { shiftKey: true }), false)).toBe("shift+b");
    expect(pressed(press("ArrowRight", { shiftKey: true }), false)).toBe("shift+right");
  });

  it("goes by the key when the layout types another alphabet", () => {
    expect(pressed(press("л", { code: "KeyK", ctrlKey: true }), false)).toBe("mod+k");
    expect(pressed(press("å", { code: "KeyA", altKey: true }), true)).toBe("alt+a");
    // On a French keyboard the key marked A sits where Q does. The letter wins.
    expect(pressed(press("a", { code: "KeyQ" }), false)).toBe("a");
  });

  it("is nothing yet while only Shift or Control is down", () => {
    expect(pressed(press("Shift", { shiftKey: true }), false)).toBeNull();
    expect(pressed(press("Control", { ctrlKey: true }), false)).toBeNull();
  });

  it("has a name for Space, Escape and the arrows", () => {
    const names = [" ", "Escape", "ArrowUp", "PageDown"].map((key) => pressed(press(key), false));
    expect(names).toEqual(["space", "esc", "up", "pagedown"]);
  });
});

it("knows which shortcuts a stray key could set off", () => {
  expect(["g b", "?", "space", "shift+n"].every(isSingleKey)).toBe(true);
  expect(["mod+k", "alt+n", "esc"].some(isSingleKey)).toBe(false);
});

describe("how shortcuts are shown", () => {
  it("uses the caps on the visitor’s own keyboard", () => {
    expect(keyCaps("mod+k", true)).toEqual([["⌘", "K"]]);
    expect(keyCaps("mod+k", false)).toEqual([["Ctrl", "K"]]);
    expect(keyCaps("g b", false)).toEqual([["G"], ["B"]]);
    expect(keyCaps("+", false)).toEqual([["+"]]);
  });

  it("reads them out in words", () => {
    expect(spokenKeys("mod+k", true)).toBe("Command K");
    expect(spokenKeys("g b", false)).toBe("G then B");
    expect(spokenKeys("?", false)).toBe("Question mark");
    expect(spokenKeys("right", false)).toBe("Right arrow");
  });

  it("writes them the way aria-keyshortcuts wants them", () => {
    expect(ariaKeys("mod+k", false)).toBe("Control+K");
    expect(ariaKeys("mod+k", true)).toBe("Meta+K");
    expect(ariaKeys("pagedown", false)).toBe("PageDown");
    expect(ariaKeys("g b", false)).toBeUndefined();
  });
});
