"use client";

import type { LucideIcon } from "lucide-react";
import { useEffect, useId, useSyncExternalStore } from "react";

/**
 * One registry behind the command palette, the keyboard shortcuts and the
 * shortcut sheet. A screen registers what it can do while it is mounted, and
 * all three pick it up:
 *
 *   useCommands(useMemo(() => [
 *     { id: "order.approve", label: "Approve order", group: "This order",
 *       keys: "mod+enter", run: approve },
 *   ], [approve]));
 */
export interface Command {
  /** "order.approve". Also how pitch mode and tests trigger it. */
  id: string;
  /** Says what happens, like a button: "Approve order". */
  label: string;
  /** Heading in the palette and the shortcut sheet: "Go to", "This order". */
  group: string;
  /** "mod+k", "a", "shift+p", "?", or a sequence: "g i". mod is Command or Ctrl. */
  keys?: string;
  /** Other words people might type to find it. */
  keywords?: string[];
  icon?: LucideIcon;
  /** Why it cannot run right now. Listed, but greyed out. */
  disabled?: string;
  /** Also works while typing in a field. Only for shortcuts that use mod. */
  whileTyping?: boolean;
  /** Works from the keyboard but is not worth listing in the palette. */
  unlisted?: boolean;
  run: () => void;
}

const layers = new Map<string, Command[]>();
const listeners = new Set<() => void>();
const NONE: Command[] = [];
let all: Command[] = NONE;

function publish() {
  all = [...layers.values()].flat();
  listeners.forEach((listener) => listener());
}

/** Registers commands while the component is mounted. Memoize the array. */
export function useCommands(commands: Command[]) {
  const layer = useId();
  useEffect(() => {
    layers.set(layer, commands);
    publish();
    return () => {
      layers.delete(layer);
      publish();
    };
  }, [layer, commands]);
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

/** Everything that can be done on this screen, in the order it was registered. */
export const useCommandList = (): Command[] => useSyncExternalStore(subscribe, () => all, () => NONE);

/** Runs a command by id. False when it is not available here. */
export function runCommand(id: string): boolean {
  const command = all.findLast((c) => c.id === id && !c.disabled);
  command?.run();
  return command != null;
}

/* ------------------------------------------------------------------ */
/* Keyboard                                                            */
/* ------------------------------------------------------------------ */

const SEQUENCE_MS = 900;

function chordOf(event: KeyboardEvent): string {
  const key = event.key === " " ? "space" : event.key.toLowerCase();
  const named = key.length > 1;
  return [
    (event.metaKey || event.ctrlKey) && "mod",
    event.altKey && "alt",
    // "?" already says shift was held.
    event.shiftKey && (named || /[a-z]/.test(key)) && "shift",
    key,
  ]
    .filter(Boolean)
    .join("+");
}

const isTyping = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));

/**
 * Listens for every registered shortcut. Mounted once, by the shell. Plain
 * letters are left alone while someone is typing or a dialog is open.
 */
export function listenForShortcuts(): () => void {
  let pending = "";
  let timer = 0;

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented || event.isComposing) return;
    if (/^(Control|Shift|Alt|Meta)$/.test(event.key)) return;

    const quiet = isTyping(event.target) || document.querySelector("dialog[open]") != null;
    const chord = chordOf(event);
    const typed = pending ? `${pending} ${chord}` : chord;
    window.clearTimeout(timer);
    pending = "";

    const usable = all.filter((c) => c.keys && (!quiet || c.whileTyping));
    const hit = usable.findLast((c) => c.keys === typed) ?? usable.findLast((c) => c.keys === chord);
    if (hit) {
      event.preventDefault();
      if (!hit.disabled) hit.run();
      return;
    }
    if (usable.some((c) => c.keys!.startsWith(`${typed} `))) {
      pending = typed;
      timer = window.setTimeout(() => (pending = ""), SEQUENCE_MS);
    }
  };

  window.addEventListener("keydown", onKeyDown);
  return () => {
    window.clearTimeout(timer);
    window.removeEventListener("keydown", onKeyDown);
  };
}

const KEY_LABEL: Record<string, string> = {
  enter: "Enter",
  escape: "Esc",
  arrowup: "Up",
  arrowdown: "Down",
  arrowleft: "Left",
  arrowright: "Right",
  space: "Space",
  shift: "Shift",
  alt: "Alt",
  backspace: "Backspace",
};

/** "mod+enter" as printable keys: [["Ctrl", "Enter"]]. A sequence has one entry per press. */
export function keyLabels(keys: string, mac: boolean): string[][] {
  return keys.split(" ").map((chord) =>
    chord
      .split("+")
      .map((key) => (key === "mod" ? (mac ? "\u2318" : "Ctrl") : (KEY_LABEL[key] ?? key.toUpperCase()))),
  );
}
