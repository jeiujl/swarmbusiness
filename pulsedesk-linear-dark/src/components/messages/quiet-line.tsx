"use client";

import {
  CalendarCheck,
  FileText,
  Globe,
  type LucideIcon,
  MessageSquareCheck,
  MessageSquareOff,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  StickyNote,
  Voicemail,
} from "lucide-react";
import type { ReactNode } from "react";
import { CONSENT, StageIcon } from "@/components/lead";
import { clock, duration, plural } from "@/lib/format";
import { useVertical } from "@/lib/store";
import type { QuietEvent } from "./thread-items";

type CallEvent = Extract<QuietEvent, { kind: "call" }>;

/** What a call came to, with the time that matters: how long it rang, or how long they talked. */
function callLine({ direction, outcome, durationSec }: CallEvent): {
  icon: LucideIcon;
  text: string;
} {
  const lasted = durationSec ? `, ${duration(durationSec * 1000)}` : "";
  if (direction === "out") {
    return {
      icon: PhoneOutgoing,
      text: outcome === "answered" ? `Called them${lasted}` : "Called them, no answer",
    };
  }
  if (outcome === "answered") return { icon: PhoneIncoming, text: `Answered call${lasted}` };
  if (outcome === "voicemail") return { icon: Voicemail, text: `Missed call, voicemail${lasted}` };
  return {
    icon: PhoneMissed,
    text: durationSec
      ? `Missed call, rang for ${plural(durationSec, "second")}`
      : "Missed call",
  };
}

function Line({
  icon: Icon,
  mark,
  at,
  children,
  detail,
}: {
  icon?: LucideIcon;
  mark?: ReactNode;
  at: number;
  children: ReactNode;
  /** Longer words below the line: a voicemail, a note, the answers on a form. */
  detail?: ReactNode;
}) {
  return (
    <div className="flex gap-2 text-xs text-ink-3">
      <span className="flex h-[1.5em] shrink-0 items-center">
        {mark ?? (Icon && <Icon aria-hidden className="size-3.5" strokeWidth={1.75} />)}
      </span>
      <div className="min-w-0 flex-1">
        <p className="flex items-baseline gap-3">
          <span className="min-w-0 flex-1 break-words">{children}</span>
          <time className="shrink-0 text-2xs">{clock(at)}</time>
        </p>
        {detail}
      </div>
    </div>
  );
}

const DETAIL = "mt-1 max-w-[60ch] text-sm break-words whitespace-pre-wrap text-ink-2";

/** One thing that happened between the messages, said quietly. */
export function QuietLine({
  event,
  fill,
}: {
  event: QuietEvent;
  /** Puts the business and the person into the words. */
  fill: (template: string) => string;
}) {
  const { stageLabels, business } = useVertical();
  switch (event.kind) {
    case "call": {
      const { icon, text } = callLine(event);
      const isTheirWords = event.direction === "in" && event.outcome === "voicemail";
      return (
        <Line
          icon={icon}
          at={event.at}
          detail={
            event.note && (
              <p className={DETAIL}>
                {isTheirWords ? `“${fill(event.note)}”` : fill(event.note)}
              </p>
            )
          }
        >
          {text}
        </Line>
      );
    }
    case "form":
      return (
        <Line
          icon={Globe}
          at={event.at}
          detail={
            <dl className="mt-1.5 grid max-w-[60ch] grid-cols-[minmax(0,auto)_minmax(0,1fr)] gap-x-4 gap-y-1 border-l pl-3 text-sm">
              {event.fields.map(({ label, value }) => (
                <div key={label} className="col-span-2 grid grid-cols-subgrid">
                  <dt className="max-w-40 text-ink-3">{label}</dt>
                  <dd className="break-words whitespace-pre-wrap text-ink">{fill(value)}</dd>
                </div>
              ))}
            </dl>
          }
        >
          Web form: {event.formName}
        </Line>
      );
    case "stage":
      return (
        <Line mark={<StageIcon stage={event.to} />} at={event.at}>
          {event.by === "ai" ? `${business.agentName}, AI,` : "Your team"} moved this to{" "}
          {stageLabels[event.to]}
        </Line>
      );
    case "booking":
      return (
        <Line icon={CalendarCheck} at={event.at}>
          <span className="text-ink-2">Booked: {fill(event.label)}</span>
        </Line>
      );
    case "quote":
      return (
        <Line icon={FileText} at={event.at}>
          <span className="text-ink-2">{fill(event.label)}</span>
        </Line>
      );
    case "consent":
      return (
        <Line
          icon={event.to === "opted_out" ? MessageSquareOff : MessageSquareCheck}
          at={event.at}
        >
          <span className="text-ink-2">{CONSENT[event.to].label}.</span> {fill(event.note)}
        </Line>
      );
    case "note":
      return (
        <Line
          icon={StickyNote}
          at={event.at}
          detail={<p className={DETAIL}>{fill(event.body)}</p>}
        >
          Note from {fill(event.author)}, only your team sees it
        </Line>
      );
  }
}
