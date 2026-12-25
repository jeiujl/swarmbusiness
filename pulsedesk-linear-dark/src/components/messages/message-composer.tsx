"use client";

import { useState } from "react";
import { Button, Textarea } from "@/components/ui";
import { usePulse } from "@/lib/store";
import type { Lead } from "@/lib/types";

/** STUB: agent 3 builds the real composer. The props are the contract. */
export function MessageComposer({ lead, className }: { lead: Lead; className?: string }) {
  const [body, setBody] = useState("");
  const sendMessage = usePulse((state) => state.sendMessage);
  return (
    <form
      className={className}
      onSubmit={(event) => {
        event.preventDefault();
        if (!body.trim()) return;
        sendMessage(lead.id, body.trim());
        setBody("");
      }}
    >
      <Textarea
        aria-label={`Message ${lead.name}`}
        value={body}
        onChange={(event) => setBody(event.target.value)}
      />
      <Button type="submit" className="mt-2">
        Send text
      </Button>
    </form>
  );
}
