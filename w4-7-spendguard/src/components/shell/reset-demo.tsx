"use client";

import { RotateCcw } from "lucide-react";
import { useState } from "react";
import { Button, type ButtonLook } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";

export interface ResetDemoProps extends ButtonLook {
  /** What the clock goes back to: "Thu, Dec 17, 10:40 AM ET". */
  opensAt: string;
  onReset: () => void;
  className?: string;
}

export function ResetDemo({ opensAt, onReset, variant = "ghost", size = "sm", className }: ResetDemoProps) {
  const [asking, setAsking] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} icon={RotateCcw} className={className} onClick={() => setAsking(true)}>
        Reset demo
      </Button>
      <ConfirmDialog
        open={asking}
        onCancel={() => setAsking(false)}
        title="Reset the demo?"
        confirmLabel="Reset demo"
        cancelLabel="Keep going"
        onConfirm={() => {
          setAsking(false);
          onReset();
        }}
      >
        This removes every decision, policy change, vendor change and new request made since the demo opened. The clock goes
        back to {opensAt}.
      </ConfirmDialog>
    </>
  );
}
