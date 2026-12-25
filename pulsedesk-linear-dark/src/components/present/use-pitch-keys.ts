"use client";

import { useEffect, useEffectEvent } from "react";
import type { HotkeyMap } from "@/lib/hotkeys";

const FIELDS = "input, textarea, select, [contenteditable='true']";
const OPEN_LAYER = ":is([role='dialog'], [role='menu'], [role='listbox'])[data-state='open']";
const PRESSABLE = "button, a[href], summary, [role='button'], [role='switch'], [role='checkbox']";
/** "g r" goes to the calculator. Its second key is not ours. */
const SEQUENCE_MS = 1000;

/** Somebody who tabbed to a control means that control. A mouse click only leaves focus behind. */
function belongsToControl(target: Element, key: string): boolean {
  if (key === "space") return target.closest(PRESSABLE) !== null;
  return key.startsWith("arrow") && target.closest("main *") !== null;
}

/**
 * The keys of the pitch. They come first: before the page's own keys, and before
 * whatever button was last clicked, which would otherwise be pressed again by the
 * space bar in the middle of a sentence.
 */
export function usePitchKeys(keys: HotkeyMap): void {
  const press = useEffectEvent((key: string, event: KeyboardEvent) => {
    const run = keys[key];
    if (!run) return;
    event.preventDefault();
    event.stopPropagation();
    if (!event.repeat) run(event);
  });

  useEffect(() => {
    let usesKeyboard = false;
    let sequenceUntil = 0;
    const onPointerDown = () => {
      usesKeyboard = false;
    };
    const onKeyDown = (event: KeyboardEvent) => {
      const key = event.key === " " ? "space" : event.key.toLowerCase();
      const inSequence = event.timeStamp < sequenceUntil;
      sequenceUntil = key === "g" ? event.timeStamp + SEQUENCE_MS : 0;
      if (key === "tab") usesKeyboard = true;

      if (inSequence || event.defaultPrevented || event.isComposing) return;
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (document.querySelector(OPEN_LAYER)) return;
      if (event.target instanceof Element) {
        if (event.target.closest(FIELDS)) return;
        if (usesKeyboard && belongsToControl(event.target, key)) return;
      }
      press(key, event);
    };
    window.addEventListener("pointerdown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
    };
  }, []);
}
