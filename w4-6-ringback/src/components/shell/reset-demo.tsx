"use client";

import { resetDemo } from "@/store";
import { ConfirmDialog } from "../ui/dialog";
import { toast } from "../ui/toast";

export interface ResetDemoDialogProps {
  open: boolean;
  onClose: () => void;
  /** Runs once the demo is back to how it opened. */
  onReset?: () => void;
}

/** The one place that asks before clearing everything. Any "Reset demo" button can open it. */
export function ResetDemoDialog({ open, onClose, onReset }: ResetDemoDialogProps) {
  return (
    <ConfirmDialog
      open={open}
      onClose={onClose}
      title="Reset the demo?"
      confirmLabel="Reset demo"
      danger
      onConfirm={() => {
        resetDemo();
        toast("Demo reset");
        onReset?.();
      }}
    >
      <p>
        This clears the calls you simulated, the changes you made on the board and the settings you
        edited, for all three shops. Everything goes back to how it opened.
      </p>
    </ConfirmDialog>
  );
}
