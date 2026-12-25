"use client";

import { CircleAlert, MessageSquareOff } from "lucide-react";
import { type KeyboardEvent, type RefObject, useId, useState } from "react";
import { Button, Textarea } from "@/components/ui";
import { dayLabel, firstName, plural } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useFill, useLeadEvents, usePulse, useVertical } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { cn } from "@/lib/utils";
import { useDraft } from "./drafts";
import { smsLength } from "./segments";
import type { MessageEvent } from "./thread-items";

/** "yesterday", "on Thu, Dec 3": a day inside a sentence. */
function onDay(at: number, now: number): string {
  const day = dayLabel(at, now);
  return day.includes(",") ? `on ${day}` : day.toLowerCase();
}

function lengthOf(text: string): string {
  const { characters, segments, encoding } = smsLength(text);
  const size = `${plural(characters, "character")}, ${plural(segments, "segment")}`;
  return encoding === "UCS-2" ? `${size}. Emoji and some accents take more room.` : size;
}

/** Who has the thread right now, and the button that changes it. */
function WhoAnswers({ lead, channel }: { lead: Lead; channel: MessageEvent["channel"] }) {
  const { agentName } = useVertical().business;
  const updateLead = usePulse((state) => state.updateLead);
  const setAiPaused = usePulse((state) => state.setAiPaused);
  const isYours = lead.aiPaused || lead.needsHuman !== undefined;

  let status = `${agentName}, AI, is answering. Your ${channel === "sms" ? "text" : "email"} pauses the AI.`;
  if (lead.aiPaused) status = `You have this one. ${agentName}, AI, is paused.`;
  else if (lead.needsHuman) status = `${agentName}, AI, has stopped and is waiting for a person.`;

  return (
    <div className="flex items-center justify-between gap-3">
      <p className="min-w-0 text-xs text-pretty text-ink-3">{status}</p>
      {isYours ? (
        <Button
          size="sm"
          variant="ghost"
          onClick={() => updateLead(lead.id, { aiPaused: false, needsHuman: undefined })}
        >
          Hand back to {agentName}
        </Button>
      ) : (
        <Button size="sm" variant="ghost" onClick={() => setAiPaused(lead.id, true)}>
          Take over
        </Button>
      )}
    </div>
  );
}

function OptedOut({
  lead,
  onEmail,
  className,
}: {
  lead: Lead;
  onEmail: () => void;
  className?: string;
}) {
  const now = useNow();
  const optOut = useLeadEvents(lead.id).findLast(
    (event) => event.kind === "consent" && event.to === "opted_out",
  );
  const first = firstName(lead.name);
  return (
    <div className={cn("flex items-start gap-2.5 text-sm", className)}>
      <MessageSquareOff
        aria-hidden
        className="mt-0.5 size-4 shrink-0 text-missed-ink"
        strokeWidth={1.75}
      />
      <div className="min-w-0 flex-1">
        <p className="font-medium">{first} opted out of texts</p>
        <p className="mt-0.5 text-pretty text-ink-2">
          {optOut?.kind === "consent" && `${optOut.note} ${onDay(optOut.at, now)}. `}
          Neither you nor the AI can text them unless they text START. You can call{" "}
          <span className="num whitespace-nowrap">{lead.phone}</span>
          {lead.email ? " or write an email." : "."}
        </p>
      </div>
      {lead.email && (
        <Button size="sm" onClick={onEmail}>
          Write an email
        </Button>
      )}
    </div>
  );
}

/** Where a person answers. Replies go out the way they last wrote: by text unless it was an email. */
export function MessageComposer({
  lead,
  className,
  inputRef,
}: {
  lead: Lead;
  className?: string;
  /** Lets a page put the cursor here, for the "r" key. */
  inputRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const [draft, setDraft] = useDraft(lead.id);
  const [emailTo, setEmailTo] = useState<string | null>(null);
  const events = useLeadEvents(lead.id);
  const sendMessage = usePulse((state) => state.sendMessage);
  const fill = useFill();
  const noteId = useId();

  const isEmailing = emailTo === lead.id;
  if (lead.textConsent === "opted_out" && !isEmailing) {
    return <OptedOut lead={lead} onEmail={() => setEmailTo(lead.id)} className={className} />;
  }

  const messages = events.filter((event) => event.kind === "message");
  const theirLast = messages.findLast((message) => message.direction === "in");
  const ourLast = messages.findLast((message) => message.direction === "out");
  const channel = isEmailing ? "email" : (theirLast?.channel ?? "sms");
  const verb = channel === "sms" ? "Text" : "Email";
  const body = draft.trim();

  const send = () => {
    if (!body) return;
    sendMessage(lead.id, body, channel);
    setDraft("");
  };
  const sendOnModEnter = (event: KeyboardEvent) => {
    if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return;
    if (event.nativeEvent.isComposing) return;
    event.preventDefault();
    send();
  };

  return (
    <form
      className={cn("flex flex-col gap-2", className)}
      onSubmit={(event) => {
        event.preventDefault();
        send();
      }}
    >
      <WhoAnswers lead={lead} channel={channel} />
      {channel === "sms" && ourLast?.failedReason && (
        <p className="flex items-start gap-1.5 text-xs text-missed-ink">
          <CircleAlert aria-hidden className="mt-px size-3.5 shrink-0" strokeWidth={1.75} />
          The last text did not arrive: {ourLast.failedReason}
        </p>
      )}
      <Textarea
        ref={inputRef}
        data-testid="composer-input"
        aria-label={`${verb} ${lead.name}`}
        aria-describedby={noteId}
        placeholder={`${verb} ${firstName(lead.name)}`}
        rows={1}
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={sendOnModEnter}
        className="field-sizing-content max-h-40 min-h-14 resize-none text-base pointer-coarse:min-h-12"
      />
      <div className="flex items-center justify-between gap-3">
        <p id={noteId} className="min-w-0 text-xs text-ink-3">
          {body && channel === "sms" && lengthOf(fill(body, lead))}
          {channel === "email" && `Goes to ${lead.email || "the address they wrote from"}`}
        </p>
        <Button
          type="submit"
          variant="primary"
          hotkey="mod+enter"
          disabled={!body}
          data-testid="composer-send"
        >
          {channel === "sms" ? "Send text" : "Send email"}
        </Button>
      </div>
    </form>
  );
}
