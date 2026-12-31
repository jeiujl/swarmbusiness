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
  /** Other keys that do the same: ["arrowdown"] beside "j". */
  also?: string[];
  /** Other words people might type to find it. */
  keywords?: string[];
  icon?: LucideIcon;
  /** Why it cannot run right now. Listed, but greyed out. */
  disabled?: string;
  /** Also works while typing in a field or in a dialog. Only for shortcuts that use mod. */
  whileTyping?: boolean;
  /** Also works while a dialog is open. For keys that belong to the dialog itself. */
  whileDialog?: boolean;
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

/** Adds commands under a name of their own and returns how to take them away. */
export function register(layer: string, commands: Command[]): () => void {
  layers.set(layer, commands);
  publish();
  return () => {
    layers.delete(layer);
    publish();
  };
}

/** Registers commands while the component is mounted. Memoize the array. */
export function useCommands(commands: Command[]) {
  const layer = useId();
  useEffect(() => register(layer, commands), [layer, commands]);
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

const spoken = (text: string) => text.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

/**
 * Commands someone might mean by these words, best first. Every word has to be
 * the start of a word in the label, the group or the keywords. Ones that cannot
 * run right now come last, because the reason is still worth reading.
 */
export function matchCommands(commands: Command[], query: string): Command[] {
  const words = spoken(query);
  if (words.length === 0) return [...commands.filter((c) => !c.disabled), ...commands.filter((c) => c.disabled)];
  const phrase = words.join(" ");
  return commands
    .map((command, at) => {
      const label = spoken(command.label);
      const known = [...label, ...spoken([command.group, ...(command.keywords ?? [])].join(" "))];
      if (!words.every((word) => known.some((k) => k.startsWith(word)))) return null;
      const inLabel = words.filter((word) => label.some((k) => k.startsWith(word))).length;
      const score =
        (label.join(" ").startsWith(phrase) ? 10 : 0) + inLabel / words.length - (command.disabled ? 20 : 0);
      return { command, at, score };
    })
    .filter((hit) => hit !== null)
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .map(({ command }) => command);
}

/* ------------------------------------------------------------------ */
/* Keyboard                                                            */
/* ------------------------------------------------------------------ */

const SEQUENCE_MS = 900;

function chordOf(event: KeyboardEvent): string {
  const key = event.key === " " ? "space" : event.key.toLowerCase();
  const named = key.length > 1;
  // Many keyboards type "[" and "]" with Option or AltGr, which Windows reports as Ctrl and Alt together.
  const typedWithAlt = event.altKey && !named && !/[\p{L}\d]/u.test(key);
  return [
    (event.metaKey || (event.ctrlKey && !typedWithAlt)) && "mod",
    event.altKey && !typedWithAlt && "alt",
    // "?" already says shift was held.
    event.shiftKey && (named || /[a-z]/.test(key)) && "shift",
    key,
  ]
    .filter(Boolean)
    .join("+");
}

/** Held down, these keep going. Everything else happens once per press. */
const MOVES = /^(shift\+)?(j|k|arrow(up|down|left|right)|page(up|down))$/;

const inside = (target: EventTarget | null, selector: string): boolean =>
  target instanceof Element && target.closest(selector) !== null;

/** Fields that take letters or arrow keys. A checkbox does not, so list keys go on working from one. */
const TYPING =
  "input:not([type=checkbox], [type=button], [type=submit], [type=file]), textarea, select, " +
  "[contenteditable]:not([contenteditable=false]), [role=menu], [role=listbox]";

/** Enter and space already do something on these. */
const PRESSABLE = "a[href], button, summary, input, [role=button], [role=menuitem]";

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

    const chord = chordOf(event);
    if (/^(enter|space)$/.test(chord) && inside(event.target, PRESSABLE)) return;

    const typing = inside(event.target, TYPING);
    const dialog = document.querySelector("dialog[open]") !== null;
    const usable = all.filter(
      (c) => c.whileTyping || (!typing && (!dialog || c.whileDialog)),
    );
    const typed = pending ? `${pending} ${chord}` : chord;
    window.clearTimeout(timer);
    pending = "";

    const bound = (keys: string) =>
      usable.findLast((c) => c.keys === keys || c.also?.includes(keys));
    const hit = bound(typed) ?? bound(chord);
    if (hit) {
      event.preventDefault();
      if (!hit.disabled && (!event.repeat || MOVES.test(chord))) hit.run();
      return;
    }
    if (usable.some((c) => c.keys?.startsWith(`${typed} `))) {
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
  tab: "Tab",
  pageup: "Page up",
  pagedown: "Page down",
};

/** "mod+enter" as printable keys: [["Ctrl", "Enter"]]. A sequence has one entry per press. */
export function keyLabels(keys: string, mac: boolean): string[][] {
  return keys.split(" ").map((chord) =>
    chord
      .split("+")
      .map((key) => (key === "mod" ? (mac ? "\u2318" : "Ctrl") : (KEY_LABEL[key] ?? key.toUpperCase()))),
  );
}
