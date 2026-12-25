"use client";

import { type ReactNode, useRef, useState } from "react";
import { Button, type ButtonVariant } from "./button";
import { Dialog } from "./dialog";
import { ReasonField } from "./reason-field";

export interface ReasonDialogProps {
  open: boolean;
  /** Escape, a click outside and Cancel, and after it was confirmed. */
  onClose: () => void;
  /** Names the change: "Block Tokenquay". */
  title: string;
  /** What will happen, before the person agrees to it. */
  children?: ReactNode;
  /** The same words as the title or the button that opened the dialog. */
  confirmLabel: string;
  /** Makes the change. When it cannot be made, the message appears at the field and the dialog stays open. */
  onConfirm: (reason: string) => { ok: true } | { ok: false; message: string };
  suggestions?: readonly string[];
  variant?: ButtonVariant;
}

/** Confirms a change to the controls and asks for the reason in one step. */
export function ReasonDialog(props: ReasonDialogProps) {
  const { open, onClose, title, children, confirmLabel, onConfirm, suggestions, variant = "primary" } = props;
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);

  function close() {
    setReason("");
    setError(null);
    onClose();
  }

  function confirm() {
    const result = onConfirm(reason);
    if (result.ok) {
      close();
      return;
    }
    setError(result.message);
    field.current?.focus();
  }

  return (
    <Dialog
      open={open}
      onClose={close}
      title={title}
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button variant={variant} onClick={confirm}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        {children}
        <ReasonField
          ref={field}
          autoFocus
          value={reason}
          onValueChange={(value) => {
            setReason(value);
            setError(null);
          }}
          error={error}
          suggestions={suggestions}
          onSubmit={confirm}
        />
      </div>
    </Dialog>
  );
}
