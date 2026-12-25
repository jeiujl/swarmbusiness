"use client";

import { useState } from "react";
import { isDialogOpen } from "@/lib/utils";

/** Where the person was on the page before the first dialog in a chain opened. */
let origin: HTMLElement | null = null;

function rememberOrigin(): void {
  const active = document.activeElement;
  if (!(active instanceof HTMLElement) || active === document.body) return;
  /* A dialog opened from inside another one, such as Cmd+K: the first origin still stands. */
  if (active.closest("[role='dialog']")) return;
  /* A menu closes behind the dialog it opened, so go back to the button behind the menu. */
  const menu = active.closest("[role='menu']");
  origin = menu ? document.getElementById(menu.getAttribute("aria-labelledby") ?? "") : active;
}

function returnToOrigin(event: Event): void {
  if (isDialogOpen()) {
    event.preventDefault();
    return;
  }
  const target = origin;
  origin = null;
  if (!target) return;
  event.preventDefault();
  const place = target.isConnected ? target : document.getElementById("main");
  place?.focus({ preventScroll: true });
}

/**
 * Handler for Radix's onCloseAutoFocus. Radix only returns focus to a DialogTrigger,
 * and most dialogs here are opened from a store, a hotkey or the command palette.
 * Call it from a component that mounts when the dialog opens.
 */
export function useReturnFocus(): (event: Event) => void {
  useState(rememberOrigin);
  return returnToOrigin;
}
