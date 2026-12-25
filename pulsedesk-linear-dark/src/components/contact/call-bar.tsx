"use client";

import { Copy, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button, IconButton, Input, toast } from "@/components/ui";
import { useMediaQuery } from "@/lib/hooks";
import { useBusiness } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { type CallOutcome, logCall } from "./call-actions";
import { copyText } from "./copy-text";

const TITLES: Record<CallOutcome, string> = {
  talked: "Call logged",
  voicemail: "Voicemail logged",
  no_answer: "No answer logged",
};

/** "0:07". A phone counts a call this way. */
function counted(ms: number): string {
  const seconds = Math.floor(ms / 1000);
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

function Timer({ since }: { since: number }) {
  const [now, setNow] = useState(since);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);
  return <span className="num text-ink-2">{counted(Math.max(0, now - since))}</span>;
}

/**
 * Open while someone is on the phone. It takes a strip, not the screen, so everything
 * about the caller stays readable during the call.
 */
export function CallBar({
  lead,
  startedAt,
  onClose,
}: {
  lead: Lead;
  startedAt: number;
  onClose: () => void;
}) {
  const { agentName } = useBusiness();
  const isTouch = useMediaQuery("(pointer: coarse)");
  const noteBox = useRef<HTMLInputElement>(null);
  const [note, setNote] = useState("");

  useEffect(() => {
    if (!window.matchMedia("(pointer: coarse)").matches) noteBox.current?.focus();
  }, []);

  const log = (outcome: CallOutcome) => {
    const undo = logCall(lead, outcome, { startedAt, note: note.trim() });
    toast({
      title: TITLES[outcome],
      description:
        outcome === "talked" ? `${agentName}, AI, leaves ${lead.name} to you now.` : lead.name,
      action: { label: "Undo", onClick: undo },
    });
    onClose();
  };

  return (
    <section
      aria-label={`Call with ${lead.name}`}
      onKeyDown={(event) => {
        if (event.key !== "Escape") return;
        event.preventDefault();
        onClose();
      }}
      className="flex flex-wrap items-center gap-x-4 gap-y-2 border-b bg-raised px-4 py-2.5 md:px-6"
    >
      <div className="flex min-w-0 items-center gap-1">
        {isTouch ? (
          <a href={`tel:${lead.phone}`} className="num rounded-xs py-2 text-lg font-medium underline">
            {lead.phone}
          </a>
        ) : (
          <span className="num text-lg font-medium">{lead.phone}</span>
        )}
        <IconButton
          icon={Copy}
          label="Copy the number"
          size="sm"
          onClick={() => copyText(lead.phone, "Number")}
        />
        <Timer since={startedAt} />
      </div>
      <Input
        ref={noteBox}
        aria-label="What was said"
        placeholder="What was said"
        value={note}
        onChange={(event) => setNote(event.target.value)}
        className="w-auto min-w-48 flex-1"
      />
      <div className="flex flex-wrap items-center gap-2">
        <Button size="sm" onClick={() => log("talked")}>
          We talked
        </Button>
        <Button size="sm" onClick={() => log("voicemail")}>
          Left a voicemail
        </Button>
        <Button size="sm" onClick={() => log("no_answer")}>
          No answer
        </Button>
        <IconButton icon={X} label="Close without logging" size="sm" onClick={onClose} />
      </div>
      <p className="w-full text-xs text-ink-3">
        Dial from your own phone, then say how it went. Sample numbers never ring.
      </p>
    </section>
  );
}
