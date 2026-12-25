"use client";

import { type ReactNode, useId, useRef } from "react";
import { LiveRegion } from "./announcer";
import { Button, type ButtonVariant } from "./button";
import { useLastOpenProps, useModal } from "./use-modal";

export interface DialogProps {
  open: boolean;
  /** Called for Escape and a click outside. Set `open` to false in response. */
  onClose: () => void;
  title: ReactNode;
  children: ReactNode;
  /** The buttons, last one first in importance: they are right-aligned, and stack on a phone. */
  actions: ReactNode;
}

/** A small centered dialog for a question or a short form. For anything longer, use a Drawer. */
export function Dialog(props: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const handlers = useModal(ref, props.open, props.onClose);
  const shown = useLastOpenProps(props);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      className="dialog sheet overflow-y-auto rounded-lg border border-line-strong shadow-overlay"
      {...handlers}
    >
      {shown ? (
        <div className="p-5">
          <h2 id={titleId} data-autofocus tabIndex={-1} className="text-lg font-semibold outline-none">
            {shown.title}
          </h2>
          {/* A sentence belongs to the title above it. A form starts after a clear gap. */}
          <div className="mt-1.5 text-base text-ink-2 has-data-field:mt-4">{shown.children}</div>
          <div className="mt-5 flex justify-end gap-2 max-sm:flex-col-reverse">{shown.actions}</div>
        </div>
      ) : null}
      <LiveRegion />
    </dialog>
  );
}

export interface ConfirmDialogProps {
  open: boolean;
  /** Escape, a click outside, and the cancel button. */
  onCancel: () => void;
  /** The question: "Reset the demo?" */
  title: string;
  /** What will happen, in one or two sentences. */
  children: ReactNode;
  /** Says what happens, in the same words as the button that opened the dialog: "Reset demo". */
  confirmLabel: string;
  onConfirm: () => void;
  cancelLabel?: string;
  variant?: ButtonVariant;
}

export function ConfirmDialog({
  open,
  onCancel,
  title,
  children,
  confirmLabel,
  onConfirm,
  cancelLabel = "Cancel",
  variant = "primary",
}: ConfirmDialogProps) {
  return (
    <Dialog
      open={open}
      onClose={onCancel}
      title={title}
      actions={
        <>
          <Button onClick={onCancel}>{cancelLabel}</Button>
          <Button variant={variant} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {children}
    </Dialog>
  );
}
