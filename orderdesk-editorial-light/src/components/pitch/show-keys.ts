"use client";

import { useEffect, useMemo } from "react";
import { useCommands, type Command } from "@/lib/commands";
import type { Board } from "@/lib/pitch-board";
import { back, end, next, showNotes } from "./director";

const GROUP = "Pitch mode";

/** Esc closes what is open on top, or leaves the field, before it ends the show. */
function useEscapeInTurn() {
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || !(event.target instanceof HTMLElement)) return;
      const open = document.querySelector<HTMLElement>('[popover="auto"]:popover-open');
      const notes = event.target.closest<HTMLElement>('[aria-label="Presenter"]');
      const field = notes && event.target.matches("input, textarea");
      if (!open && !field) return;
      event.preventDefault();
      if (open) open.hidePopover();
      else notes?.focus();
    };
    // Before the shortcuts, which listen on the window.
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}

/**
 * The keys of the show, listed with every other shortcut and in the palette. The
 * latest to register a key gets it, so give this the page as its key: it then
 * comes after whatever the page brought.
 */
export function ShowKeys({ phase, at, steps, notes }: Pick<Board, "phase" | "at" | "steps" | "notes">) {
  useEscapeInTurn();
  const prep = phase === "prep";
  const last = at === steps.length - 1;
  useCommands(
    useMemo((): Command[] => {
      const open = notes === "open";
      return [
        {
          id: "pitch.next",
          label: "Next step",
          group: GROUP,
          keys: "arrowright",
          also: ["pagedown"],
          disabled: last && !prep ? "This is the last step" : undefined,
          run: next,
        },
        {
          id: "pitch.back",
          label: "Step before",
          group: GROUP,
          keys: "arrowleft",
          also: ["pageup"],
          disabled: prep ? "It has not started yet" : undefined,
          run: back,
        },
        {
          id: "pitch.notes",
          label: open ? "Hide the notes" : "Show the notes",
          group: GROUP,
          keys: "h",
          disabled: prep ? "There is nothing to hide yet" : undefined,
          run: () => showNotes(open ? "hidden" : "open"),
        },
        { id: "pitch.end", label: "End the pitch", group: GROUP, keys: "escape", run: end },
      ];
    }, [prep, last, notes]),
  );
  return null;
}
