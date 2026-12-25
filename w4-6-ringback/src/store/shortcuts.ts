"use client";

import { useEffect, useId, useSyncExternalStore } from "react";
import { isSingleKey, pressed, type Shortcut } from "@/lib/shortcuts";

/*
 * One listener for every shortcut in the app. A feature lists its own with `useShortcuts` while it is
 * on screen, so the list in the help window is always the one that works right now.
 */

const PREFERENCE_KEY = "ringback:single-keys";
/** How long "g" waits for the letter that goes with it. */
const SEQUENCE_MS = 1200;

/** By whoever listed them, oldest first. */
const lists = new Map<string, readonly Shortcut[]>();
const listeners = new Set<() => void>();
/** What is on offer. Replaced only when it changes, so nobody draws it again for nothing. */
let current: readonly Shortcut[] = [];
let singleKeys: boolean | null = null;

function announce() {
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

const sameList = (a: readonly Shortcut[], b: readonly Shortcut[]) =>
  a.length === b.length &&
  a.every(
    (one, index) =>
      one.keys === b[index]?.keys && one.label === b[index].label && one.group === b[index].group,
  );

function refresh() {
  // Whoever came last has the key: a presenter's arrows beat the ones of the list underneath.
  const latest = new Map<string, Shortcut>();
  for (const list of lists.values()) for (const one of list) latest.set(one.keys, one);
  // The runners stay behind a lookup, because they change far more often than the list does.
  const next = [...latest.values()].map((one) => ({ ...one, run: () => find(one.keys)?.run() }));
  if (sameList(current, next)) return;
  current = next;
  announce();
}

function find(keys: string): Shortcut | undefined {
  return [...lists.values()].flat().findLast((one) => one.keys === keys);
}

/* ------------------------------------------------------------------ */
/* Listening                                                           */
/* ------------------------------------------------------------------ */

let waiting = "";
let timer: ReturnType<typeof setTimeout> | undefined;

function waitFor(keys: string) {
  clearTimeout(timer);
  waiting = keys;
  if (keys) timer = setTimeout(() => (waiting = ""), SEQUENCE_MS);
}

const TYPING =
  'input:not([type="checkbox"], [type="radio"], [type="range"], [type="button"]), textarea, select, [contenteditable="true"]';
/** Typing a letter in one of these jumps to the entry that starts with it. */
const PICKING = '[role="menu"], [role="listbox"]';
/** Arrows move through these. */
const STEPPED =
  '[role="radiogroup"], [role="tablist"], [role="slider"], input[type="range"], input[type="radio"]';
const PRESSABLE =
  'button, a[href], summary, input[type="checkbox"], [role="button"], [role="switch"], [role="tab"]';

const MOVES = ["left", "right", "up", "down", "home", "end", "pageup", "pagedown"];

/** Whether whatever has the focus wants this key for itself. */
function isTaken(target: EventTarget | null, keys: string): boolean {
  if (!(target instanceof Element) || !isSingleKey(keys)) return false;
  if (target.closest(TYPING) || target.closest(PICKING)) return true;
  if (MOVES.includes(keys) || keys === "space")
    return target.closest(STEPPED) !== null || isPress(target, keys);
  return isPress(target, keys);
}

const isPress = (target: Element, keys: string) =>
  (keys === "space" || keys === "enter") && target.closest(PRESSABLE) !== null;

function onKeyDown(event: KeyboardEvent) {
  if (event.defaultPrevented || event.isComposing) return;
  const now = pressed(event, isMac());
  if (!now || isTaken(event.target, now)) return;

  // After "g" only a letter that goes with it counts, or "g x" would do whatever "x" does.
  const keys = waiting ? `${waiting} ${now}` : now;
  const shortcut = find(keys);
  const opensSequence = !waiting && current.some((one) => one.keys.startsWith(`${now} `));
  waitFor(!shortcut && opensSequence ? now : "");
  if (!shortcut || !isOn(shortcut)) return;
  event.preventDefault();
  if (!event.repeat || shortcut.repeats) shortcut.run();
}

function isOn({ keys, inDialogs = false }: Shortcut): boolean {
  if (!inDialogs && document.querySelector("dialog[open]")) return false;
  return !isSingleKey(keys) || getSingleKeys();
}

/* ------------------------------------------------------------------ */
/* What the rest of the app uses                                       */
/* ------------------------------------------------------------------ */

/** Offers shortcuts for as long as the component is on screen. */
export function useShortcuts(shortcuts: readonly Shortcut[]): void {
  const id = useId();
  // Runs after every render, so a shortcut never acts on what was on screen a moment ago.
  useEffect(() => {
    lists.set(id, shortcuts);
    refresh();
  });
  useEffect(() => {
    // Adding the same listener again changes nothing, so there is only ever one.
    document.addEventListener("keydown", onKeyDown);
    return () => {
      lists.delete(id);
      if (lists.size === 0) document.removeEventListener("keydown", onKeyDown);
      refresh();
    };
  }, [id]);
}

const NONE: readonly Shortcut[] = [];

/** Every shortcut that works on this screen, in the order they were listed. */
export function useActiveShortcuts(): readonly Shortcut[] {
  return useSyncExternalStore(
    subscribe,
    () => current,
    () => NONE,
  );
}

function getSingleKeys(): boolean {
  if (singleKeys === null) {
    try {
      singleKeys = localStorage.getItem(PREFERENCE_KEY) !== "off";
    } catch {
      singleKeys = true;
    }
  }
  return singleKeys;
}

/** Whether shortcuts without Command or Control are on. Remembered in this browser. */
export function useSingleKeys(): boolean {
  return useSyncExternalStore(subscribe, getSingleKeys, () => true);
}

export function setSingleKeys(on: boolean): void {
  singleKeys = on;
  try {
    localStorage.setItem(PREFERENCE_KEY, on ? "on" : "off");
  } catch {
    // Storage is blocked. The choice still holds until the page is closed.
  }
  announce();
}

function isMac(): boolean {
  return typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);
}

const never = () => () => {};

/** Which key caps to draw. The server cannot know, so the first paint shows the ones for Windows. */
export function useIsMac(): boolean {
  return useSyncExternalStore(never, isMac, () => false);
}
