"use client";

import {
  Bot,
  CalendarCheck,
  ChevronRight,
  CircleAlert,
  Columns3,
  FileText,
  Globe,
  type LucideIcon,
  Mail,
  MessageSquare,
  MessageSquareCheck,
  MessageSquareReply,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  StickyNote,
  Voicemail,
} from "lucide-react";
import { useMemo } from "react";
import { clock, dayLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useBusiness, useFill, useLeadEvents, useVertical } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { type HistoryIcon, type HistoryLine, historyDays } from "./history-lines";

const ICONS: Record<HistoryIcon, LucideIcon> = {
  "text-in": MessageSquareReply,
  "text-out": MessageSquare,
  email: Mail,
  failed: CircleAlert,
  "call-in": PhoneIncoming,
  "call-missed": PhoneMissed,
  "call-out": PhoneOutgoing,
  voicemail: Voicemail,
  form: Globe,
  stage: Columns3,
  booking: CalendarCheck,
  quote: FileText,
  consent: MessageSquareCheck,
  note: StickyNote,
  ai: Bot,
};

function Steps({ line }: { line: HistoryLine }) {
  return (
    <details className="group">
      <summary className="-my-0.5 inline-flex cursor-pointer list-none items-center gap-1 rounded-xs py-0.5 [&::-webkit-details-marker]:hidden">
        {line.what}
        <ChevronRight
          aria-hidden
          className="size-3.5 shrink-0 text-ink-3 transition-transform duration-120 group-open:rotate-90"
          strokeWidth={1.75}
        />
      </summary>
      <ol className="mt-1.5 flex flex-col gap-1 text-ink-2">
        {line.steps?.map(({ label, detail, atMs }) => (
          <li key={label + atMs} className="flex gap-3">
            <span className="num w-9 shrink-0 text-ink-3">{(atMs / 1000).toFixed(1)}s</span>
            <span className="min-w-0">
              {label}
              {detail && <span className="text-ink-3">. {detail}</span>}
            </span>
          </li>
        ))}
      </ol>
    </details>
  );
}

function Line({ line }: { line: HistoryLine }) {
  const Icon = ICONS[line.icon];
  return (
    <li className="flex gap-3 py-2">
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0 text-ink-3" strokeWidth={1.75} />
      <div className="min-w-0 flex-1">
        {line.steps ? <Steps line={line} /> : <p className="wrap-break-word">{line.what}</p>}
        {line.detail && (
          <p className="mt-0.5 line-clamp-3 max-w-[72ch] wrap-break-word whitespace-pre-line text-ink-2">
            {line.detail}
          </p>
        )}
      </div>
      <time dateTime={new Date(line.at).toISOString()} className="shrink-0 text-xs text-ink-3">
        {clock(line.at)}
      </time>
    </li>
  );
}

/** Everything that ever happened with this person, newest first. */
export function HistoryPane({ lead }: { lead: Lead }) {
  const { stageLabels } = useVertical();
  const { agentName } = useBusiness();
  const events = useLeadEvents(lead.id);
  const fill = useFill();
  const now = useNow();
  const days = useMemo(
    () =>
      historyDays(events, {
        name: lead.name,
        agentName,
        stageLabels,
        fill: (template) => fill(template, lead),
      }),
    [events, lead, agentName, stageLabels, fill],
  );
  if (days.length === 0) return <p className="text-ink-3">Nothing has happened yet.</p>;
  return (
    <div className="flex flex-col gap-4">
      {days.map(({ day, lines }) => (
        <section key={day}>
          <h2 className="border-b pb-1.5 text-xs font-medium text-ink-3">{dayLabel(day, now)}</h2>
          <ol className="divide-y">
            {lines.map((line) => (
              <Line key={line.id} line={line} />
            ))}
          </ol>
        </section>
      ))}
    </div>
  );
}
