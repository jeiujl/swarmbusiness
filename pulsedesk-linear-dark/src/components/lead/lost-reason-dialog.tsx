"use client";

import { type KeyboardEvent, useId, useState } from "react";
import { Button, Dialog, DialogContent, Input } from "@/components/ui";
import { useVertical } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { LOST_REASONS } from "./lost-reasons";

/** Up and down walk the reasons, the way they would in a menu. */
function walkReasons(event: KeyboardEvent<HTMLDivElement>): void {
  const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
  if (!step || event.target instanceof HTMLInputElement) return;
  const buttons = [...event.currentTarget.querySelectorAll<HTMLButtonElement>("[data-reason]")];
  const at = buttons.indexOf(event.target as HTMLButtonElement);
  event.preventDefault();
  buttons[(at + step + buttons.length) % buttons.length]?.focus();
}

function Reasons({ lead, onPick }: { lead: Lead; onPick: (reason: string) => void }) {
  const { stageLabels } = useVertical();
  const [other, setOther] = useState("");
  const headings = useId();
  return (
    <div onKeyDown={walkReasons} className="flex flex-col gap-3">
      {LOST_REASONS[lead.verticalId].map((group, i) => (
        <div key={group.title ?? i}>
          {group.title && (
            <h3 id={`${headings}-${i}`} className="pb-1 text-xs text-ink-3">
              {group.title}
            </h3>
          )}
          <ul aria-labelledby={group.title ? `${headings}-${i}` : undefined} className="-mx-2">
            {group.reasons.map((reason, j) => (
              <li key={reason}>
                <button
                  type="button"
                  data-reason
                  autoFocus={i === 0 && j === 0}
                  onClick={() => onPick(reason)}
                  className="flex min-h-8 w-full items-center rounded-md px-2 py-1 text-left text-sm hover:bg-hover active:bg-selected pointer-coarse:min-h-11"
                >
                  {reason}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <form
        className="flex gap-2 border-t pt-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (other.trim()) onPick(other.trim());
        }}
      >
        <Input
          aria-label="Another reason"
          placeholder="Another reason"
          value={other}
          maxLength={80}
          onChange={(event) => setOther(event.target.value)}
          className="min-w-0 flex-1"
        />
        <Button type="submit" disabled={!other.trim()} className="pointer-coarse:h-11">
          Move to {stageLabels.lost}
        </Button>
      </form>
    </div>
  );
}

/** One press on a reason is the whole job. Closing it leaves the lead where it was. */
export function LostReasonDialog({
  lead,
  onPick,
  onCancel,
}: {
  /** The dialog is open while there is one. */
  lead: Lead | undefined;
  onPick: (reason: string) => void;
  onCancel: () => void;
}) {
  const { stageLabels } = useVertical();
  return (
    <Dialog open={lead !== undefined} onOpenChange={(open) => !open && onCancel()}>
      {lead && (
        <DialogContent
          title={`What happened with ${lead.name}?`}
          description={`Pick a reason to move them to ${stageLabels.lost}.`}
          className="md:w-[min(26rem,calc(100vw-2rem))]"
        >
          <Reasons key={lead.id} lead={lead} onPick={onPick} />
        </DialogContent>
      )}
    </Dialog>
  );
}
