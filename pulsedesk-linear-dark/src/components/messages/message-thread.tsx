"use client";

import { CircleAlert, Paperclip } from "lucide-react";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui";
import { clock, dayLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useFill, useVertical } from "@/lib/store";
import type { Lead, TimelineEvent } from "@/lib/types";
import { cn } from "@/lib/utils";
import { MessageBubble } from "./message-bubble";
import { QuietLine } from "./quiet-line";
import { type MessageEvent, type ThreadItem, threadItems } from "./thread-items";

function DayDivider({ at }: { at: number }) {
  const now = useNow();
  return (
    <div className="flex items-center gap-3 text-xs font-medium text-ink-3">
      <span aria-hidden className="h-px flex-1 bg-line" />
      <time dateTime={new Date(at).toISOString()}>{dayLabel(at, now)}</time>
      <span aria-hidden className="h-px flex-1 bg-line" />
    </div>
  );
}

function Attachments({ items }: { items: string[] }) {
  return (
    <ul className="mt-2 flex flex-col gap-1 border-t border-line-strong pt-2 text-sm text-ink-2">
      {items.map((item) => (
        <li key={item} className="flex items-start gap-1.5">
          <Paperclip aria-hidden className="mt-0.5 size-3.5 shrink-0" strokeWidth={1.75} />
          <span className="min-w-0 break-words">
            <span className="sr-only">Attached: </span>
            {item}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Message({
  item: { event, language, starts, ends },
  lead,
}: {
  item: Extract<ThreadItem, { type: "message" }>;
  lead: Lead;
}) {
  const fill = useFill();
  const { business } = useVertical();
  const sender: Record<MessageEvent["author"], string> = {
    customer: lead.name,
    ai: `${business.agentName}, AI`,
    human: "Your team",
  };
  const how = [
    event.channel === "email" && "by email",
    language === "es" && "in Spanish",
  ].filter(Boolean);

  let footer: ReactNode = ends && clock(event.at);
  if (event.failedReason) {
    footer = (
      <span className="flex items-start gap-1.5 text-xs">
        <CircleAlert
          aria-hidden
          className="mt-px size-3.5 shrink-0 text-missed-ink"
          strokeWidth={1.75}
        />
        <span>
          <span className="text-missed-ink">Not delivered: {event.failedReason}</span>{" "}
          <time className="ml-1 text-2xs whitespace-nowrap">{clock(event.at)}</time>
        </span>
      </span>
    );
  }

  return (
    <MessageBubble
      author={event.author}
      lang={language === "es" ? "es" : undefined}
      label={starts && [sender[event.author], ...how].join(", ")}
      footer={footer}
    >
      {event.subject && <p className="mb-1 font-medium">{fill(event.subject, lead)}</p>}
      {fill(event.body, lead)}
      {event.attachments && event.attachments.length > 0 && (
        <Attachments items={event.attachments} />
      )}
    </MessageBubble>
  );
}

/** One person's whole conversation: texts, emails, calls, forms, bookings and quotes, oldest first. */
export function MessageThread({
  lead,
  events,
  className,
}: {
  lead: Lead;
  /** Oldest first. */
  events: TimelineEvent[];
  className?: string;
}) {
  const fill = useFill();
  const items = threadItems(events);

  if (items.length === 0) {
    return (
      <EmptyState
        className={className}
        title="No messages yet"
        body="Calls, texts, emails and web forms with this person show up here."
      />
    );
  }

  return (
    <div
      role="log"
      aria-label={`Conversation with ${lead.name}`}
      className={cn("flex flex-col", className)}
    >
      {items.map((item) => (
        <div
          key={item.key}
          className={cn(
            "flex flex-col not-first:mt-4",
            item.type === "message" && !item.starts && "not-first:mt-1",
            item.type === "day" && "not-first:mt-6",
          )}
        >
          {item.type === "day" && <DayDivider at={item.at} />}
          {item.type === "message" && <Message item={item} lead={lead} />}
          {item.type === "quiet" && (
            <QuietLine event={item.event} fill={(template) => fill(template, lead)} />
          )}
        </div>
      ))}
    </div>
  );
}
