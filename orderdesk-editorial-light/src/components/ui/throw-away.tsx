"use client";

import { Fragment, useState, type ReactNode } from "react";
import { useSettling } from "@/lib/settling";
import { Button } from "./button";

/**
 * For a dialog with work in it. Escape and Close ask first whether it can go,
 * with the two answers where the buttons of the dialog were.
 */
export function useThrowAway({
  changed,
  what = "your changes",
  away = "Throw them away",
  onThrowAway,
  onKeep,
}: {
  /** There is something to lose. */
  changed: boolean;
  what?: string;
  away?: string;
  onThrowAway: () => void;
  /** Puts the keyboard back to where the work is. */
  onKeep: () => void;
}) {
  const [asked, setAsked] = useState(false);
  const settling = useSettling(asked);
  const keep = () => {
    setAsked(false);
    onKeep();
  };
  const ask = () => (changed ? setAsked(true) : onThrowAway());

  return {
    /** For the dialog's onLeave. */
    onLeave: changed ? (asked ? keep : ask) : undefined,
    /** For the dialog's own way out, such as Cancel. */
    ask,
    /** Somebody went on working, so the question is off the table. */
    forget: () => setAsked(false),
    footer: (buttons: ReactNode) => (
      <div className="flex w-full flex-wrap items-center justify-end gap-2" {...settling}>
        {/* Keys, so that no button of the one is taken over by the other: the way back would then still submit the form. */}
        {asked && changed ? (
          <Fragment key="asked">
            <p role="alert" className="mr-auto font-medium max-sm:w-full">
              Throw away {what}?
            </p>
            <Button onClick={onThrowAway}>{away}</Button>
            <Button variant="primary" autoFocus onClick={keep}>
              Keep editing
            </Button>
          </Fragment>
        ) : (
          <Fragment key="buttons">{buttons}</Fragment>
        )}
      </div>
    ),
  };
}
