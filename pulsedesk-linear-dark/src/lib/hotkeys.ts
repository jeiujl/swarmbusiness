"use client";

import { useEffect, useRef } from "react";
import { isDialogOpen } from "./utils";

/**
 * One keydown listener for the whole app.
 *
 *   useHotkeys({ "mod+k": openPalette, "g p": goToPipeline, "?": openHelp })
 *
 * - "mod" is Cmd on a Mac and Ctrl elsewhere.
 * - "g p" is a sequence: press g, then p within a second.
 * - The most recently mounted hook wins, so a page or overlay can override a global key.
 * - Ignored while typing or while a dialog is open unless the hook opts in.
 * - Give each key a label and it appears in the "?" help while the hook is active.
 */
export type HotkeyMap = Record<string, (event: KeyboardEvent) => void>;

interface HotkeyOptions {
  enabled?: boolean;
  allowInInput?: boolean;
  allowInDialog?: boolean;
  /** Heading in the help dialog: "Pipeline". Defaults to "Everywhere". */
  group?: string;
  /** What each key does, by combo: { "e": "Open contact" }. */
  labels?: Record<string, string>;
}

export interface HotkeyHelp {
  group: string;
  items: { keys: string; label: string }[];
}

interface Entry {
  current: HotkeyMap;
  options: HotkeyOptions;
}

const SEQUENCE_WINDOW_MS = 1000;
const entries: Entry[] = [];
let prefix: string | null = null;
let prefixTimer: ReturnType<typeof setTimeout> | undefined;

/** Elements that already give Space, Enter or arrows a meaning of their own. */
const PRESSABLE = "button, a[href], summary, [role='button'], [role='switch'], [role='checkbox']";
const ARROW_OWNERS =
  "[role='slider'], [role='tab'], [role='radio'], [role='menuitem'], [role='menuitemradio'], [role='option'], [role='combobox'], [role='listbox']";

function isTyping(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  if (target instanceof HTMLInputElement) {
    return !["checkbox", "radio", "range", "button", "submit"].includes(target.type);
  }
  return target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
}

function ownsKey(target: EventTarget | null, key: string): boolean {
  if (!(target instanceof HTMLElement)) return false;
  /* An open menu takes every key: typing a letter finds a row. */
  if (target.closest("[role='menu']")) return true;
  if (key === "space" || key === "enter") return target.closest(PRESSABLE) !== null;
  if (key.startsWith("arrow") || key === "home" || key === "end") {
    return target.closest(ARROW_OWNERS) !== null || target instanceof HTMLInputElement;
  }
  return false;
}

function comboFor(event: KeyboardEvent): string {
  const key = event.key === " " ? "space" : event.key.toLowerCase();
  const isPrintableSymbol = event.key.length === 1 && !/[a-z0-9 ]/i.test(event.key);
  const parts: string[] = [];
  if (event.metaKey || event.ctrlKey) parts.push("mod");
  if (event.altKey) parts.push("alt");
  if (event.shiftKey && !isPrintableSymbol) parts.push("shift");
  parts.push(key);
  return parts.join("+");
}

function clearPrefix(): void {
  prefix = null;
  clearTimeout(prefixTimer);
}

function find(combo: string, typing: boolean, dialogOpen: boolean) {
  for (let i = entries.length - 1; i >= 0; i--) {
    const { current, options } = entries[i];
    if (options.enabled === false) continue;
    if (typing && !options.allowInInput) continue;
    if (dialogOpen && !options.allowInDialog) continue;
    if (current[combo]) return current[combo];
  }
  return undefined;
}

function startsSequence(combo: string, typing: boolean, dialogOpen: boolean): boolean {
  return entries.some(
    ({ current, options }) =>
      options.enabled !== false &&
      (!typing || options.allowInInput) &&
      (!dialogOpen || options.allowInDialog) &&
      Object.keys(current).some((key) => key.startsWith(`${combo} `)),
  );
}

function onKeyDown(event: KeyboardEvent): void {
  if (event.defaultPrevented || event.isComposing) return;
  if (["Shift", "Meta", "Control", "Alt"].includes(event.key)) return;
  if (event.repeat && !event.key.startsWith("Arrow")) return;

  const combo = comboFor(event);
  const typing = isTyping(event.target);
  const dialogOpen = isDialogOpen();
  if (!combo.includes("mod+") && ownsKey(event.target, combo)) return;

  if (prefix) {
    const sequence = find(`${prefix} ${combo}`, typing, dialogOpen);
    clearPrefix();
    if (sequence) {
      event.preventDefault();
      sequence(event);
      return;
    }
  }

  if (startsSequence(combo, typing, dialogOpen)) {
    prefix = combo;
    clearTimeout(prefixTimer);
    prefixTimer = setTimeout(clearPrefix, SEQUENCE_WINDOW_MS);
    event.preventDefault();
    return;
  }

  const handler = find(combo, typing, dialogOpen);
  if (handler) {
    event.preventDefault();
    handler(event);
  }
}

/** Every labelled key that works right now. Call it when the help opens. */
export function activeHotkeys(): HotkeyHelp[] {
  const groups = new Map<string, HotkeyHelp["items"]>();
  for (const { options } of entries) {
    if (options.enabled === false || !options.labels) continue;
    const group = options.group ?? "Everywhere";
    const items = groups.get(group) ?? [];
    for (const [keys, label] of Object.entries(options.labels)) {
      if (!items.some((item) => item.keys === keys)) items.push({ keys, label });
    }
    groups.set(group, items);
  }
  return [...groups].map(([group, items]) => ({ group, items }));
}

export function useHotkeys(map: HotkeyMap, options: HotkeyOptions = {}): void {
  const { enabled = true, allowInInput = false, allowInDialog = false, group, labels } = options;
  const entry = useRef<Entry | null>(null);

  useEffect(() => {
    const created: Entry = { current: {}, options: {} };
    entry.current = created;
    if (entries.length === 0) window.addEventListener("keydown", onKeyDown);
    entries.push(created);
    return () => {
      entries.splice(entries.indexOf(created), 1);
      if (entries.length === 0) window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!entry.current) return;
    entry.current.current = map;
    entry.current.options = { enabled, allowInInput, allowInDialog, group, labels };
  });
}
