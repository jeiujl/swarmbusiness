"use client";

import { type MouseEvent, type RefObject, type SyntheticEvent, useEffect, useLayoutEffect, useRef, useState } from "react";
import { enterTopLayer, keepScrollbarSpace, leaveTopLayer } from "./top-layer";

/** The exit transition in globals.css, plus a frame. */
const EXIT_MS = 200;

/**
 * Drives a native <dialog>: opens it as a modal and closes it on Escape or a click outside. The browser traps the
 * focus and hands it back to where it came from. The focus starts on the title, or on the last element inside with
 * `data-autofocus` when the content claims it.
 */
export function useModal(dialog: RefObject<HTMLDialogElement | null>, open: boolean, onClose: () => void) {
  const pressedOutside = useRef(false);

  useLayoutEffect(() => {
    const element = dialog.current;
    if (!open || !element) return;
    keepScrollbarSpace();
    element.showModal();
    [...element.querySelectorAll<HTMLElement>("[data-autofocus]")].at(-1)?.focus({ preventScroll: true });
    enterTopLayer(element);
    // Runs both when `open` turns false and when the dialog is removed while open. Closing it here, before it
    // leaves the page, is what lets the browser give the focus back.
    return () => {
      element.close();
      leaveTopLayer(element);
    };
  }, [dialog, open]);

  // React passes `cancel` and `close` up through its tree, which browsers do not. The first check in both keeps a dialog
  // that was opened from inside this one from closing this one too.
  return {
    onCancel: (event: SyntheticEvent<HTMLDialogElement>) => {
      if (event.target !== event.currentTarget) return;
      // The caller owns `open`, so the dialog closes when the caller says so.
      event.preventDefault();
      onClose();
    },
    onClose: (event: SyntheticEvent<HTMLDialogElement>) => {
      // Some browsers force a dialog shut on a second Escape without asking first.
      if (event.target === event.currentTarget && open) onClose();
    },
    onMouseDown: (event: MouseEvent<HTMLDialogElement>) => {
      pressedOutside.current = isOutside(event);
    },
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      // Both ends of the click must be outside, so dragging a text selection out of the dialog does not close it.
      if (pressedOutside.current && isOutside(event)) onClose();
      pressedOutside.current = false;
    },
  };
}

/** A click on the backdrop is reported on the dialog itself, at a point outside its box. */
function isOutside(event: MouseEvent<HTMLDialogElement>): boolean {
  if (event.target !== event.currentTarget) return false;
  const box = event.currentTarget.getBoundingClientRect();
  const insideX = event.clientX >= box.left && event.clientX <= box.right;
  const insideY = event.clientY >= box.top && event.clientY <= box.bottom;
  return !(insideX && insideY);
}

/**
 * The props to render with. While a dialog plays its exit these are the last ones it had when open, because the
 * caller has usually cleared the content already. Null once the exit is over, so closed dialogs hold no content.
 */
export function useLastOpenProps<P extends { open: boolean }>(props: P): P | null {
  const [last, setLast] = useState<P | null>(props.open ? props : null);
  if (props.open && last !== props) setLast(props);

  const { open } = props;
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setLast(null), EXIT_MS);
    return () => clearTimeout(timer);
  }, [open]);

  return props.open ? props : last;
}
