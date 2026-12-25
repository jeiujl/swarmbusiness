"use client";

import { type RefObject, useRef } from "react";
import { MessageComposer, MessageThread, useStickToBottom } from "@/components/messages";
import { useLeadEvents } from "@/lib/store";
import type { Lead } from "@/lib/types";

/** The thread scrolls, the answer box stays put. Its parent decides how tall it is. */
export function ConversationPane({
  lead,
  inputRef,
}: {
  lead: Lead;
  inputRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const events = useLeadEvents(lead.id);
  const box = useRef<HTMLDivElement>(null);
  useStickToBottom(box);
  return (
    <>
      <div
        ref={box}
        tabIndex={0}
        role="region"
        aria-label="Messages"
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:-outline-offset-2"
      >
        <div className="mx-auto max-w-4xl px-4 py-4 md:px-6">
          <MessageThread lead={lead} events={events} />
        </div>
      </div>
      <div data-present="hide" className="border-t">
        <MessageComposer
          lead={lead}
          inputRef={inputRef}
          className="mx-auto max-w-4xl px-4 py-3 md:px-6"
        />
      </div>
    </>
  );
}
