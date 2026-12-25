"use client";

import { useEffect, useEffectEvent } from "react";
import { EmptyState, LinkButton } from "@/components/ui";
import type { Act } from "@/lib/pitch-board";
import { Notes } from "./notes";
import { useShow } from "./second-window";

const KEYS: Record<string, Act> = {
  ArrowRight: { do: "next" },
  PageDown: { do: "next" },
  ArrowLeft: { do: "back" },
  PageUp: { do: "back" },
  Escape: { do: "end" },
};

/** The keys of the show work here too, and the app's own shortcuts do not: this window is only for reading. */
function useNoteKeys(send: (act: Act) => void) {
  const press = useEffectEvent((event: KeyboardEvent) => {
    // The shortcuts listen on the window, one step further out.
    event.stopPropagation();
    const act = KEYS[event.key];
    const typing = event.target instanceof HTMLElement && event.target.matches("input, textarea");
    const plain = !event.ctrlKey && !event.metaKey && !event.altKey && !event.shiftKey;
    const covered = document.querySelector('[popover="auto"]:popover-open') !== null;
    if (!act || !plain || typing || covered || event.defaultPrevented) return;
    event.preventDefault();
    send(act);
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => press(event);
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, []);
}

/** The notes on their own, for the screen the audience does not see. */
export function PresenterWindow() {
  const { reception, board, send } = useShow();
  useNoteKeys(send);

  if (reception === "on" && board) {
    return (
      <Notes
        board={board}
        place="window"
        act={(act) => {
          send(act);
          if (act.do === "notes") window.close();
        }}
      />
    );
  }
  return (
    <div className="flex h-full items-center justify-center bg-desk p-6">
      {reception === "over" ? (
        <EmptyState title="The pitch has ended">You can close this window.</EmptyState>
      ) : reception === "alone" ? (
        <EmptyState
          title="No pitch is running here"
          action={<LinkButton href="/?pitch=cold">Start a pitch</LinkButton>}
        >
          This page holds the notes of a pitch in another window. Start one, then choose “Open notes in a second
          window”.
        </EmptyState>
      ) : (
        <p role="status" className="text-body text-ink-2">
          Waiting for the other window
        </p>
      )}
    </div>
  );
}
