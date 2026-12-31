import clsx from "clsx";
import {
  CircleAlert,
  CircleCheck,
  CircleDashed,
  CircleQuestionMark,
  Eye,
  FileText,
  Hourglass,
  Mail,
  MailX,
  MessageSquareReply,
  MessageSquareText,
  ReceiptText,
  Wrench,
  type LucideIcon,
} from "lucide-react";
import { Quoted, Skeleton } from "@/components/ui";
import { isTheirTitle } from "@/lib/documents";
import { dayLabel } from "@/lib/format";
import { attentionIn, daysLeft, standingDetail, standingLabel, type InboxRow } from "@/lib/inbox";
import type { OpenOrder } from "@/lib/store";
import type { Channel, OrderHeader, SourceDoc } from "@/lib/types";

/** How a request's channel, date and state are written, the same in the list, the run and the palette. */

export const CHANNEL_ICON: Record<Channel, LucideIcon> = {
  email: Mail,
  pdf: FileText,
  text: MessageSquareText,
};

const LOOK: Record<string, { icon: LucideIcon; tone: string }> = {
  ready: { icon: CircleCheck, tone: "text-good" },
  partial: { icon: CircleQuestionMark, tone: "text-check" },
  fixes: { icon: Wrench, tone: "text-check" },
  look: { icon: Eye, tone: "text-check" },
  waiting: { icon: Hourglass, tone: "text-ink-3" },
  empty: { icon: CircleDashed, tone: "text-ink-3" },
  account: { icon: CircleAlert, tone: "text-check" },
  answer: { icon: MessageSquareReply, tone: "text-carbon" },
  approved: { icon: ReceiptText, tone: "text-ink-3" },
  aside: { icon: MailX, tone: "text-ink-3" },
};

/** Their subject line, in the typeface of everything they wrote. A name we gave it, or a file's, is not theirs. */
export const Subject = ({ doc, className }: { doc: SourceDoc; className?: string }) =>
  isTheirTitle(doc) ? <Quoted className={className}>{doc.title}</Quoted> : <span className={clsx("text-ink-2", className)}>{doc.title}</span>;

/** Why it is a rush, in their words. A courier that somebody chose here is not a quotation. */
export const Hurry = ({ rush: { value, span } }: { rush: NonNullable<OrderHeader["rush"]> }) =>
  span ? <Quoted className="rounded-sheet bg-canary px-1 text-ink!">{value}</Quoted> : <span>{value}</span>;

/** Where it stands, as an icon and a word, with what is behind it on a second line. */
export function StandingMark({ row }: { row: InboxRow }) {
  const { standing, open } = row;
  if (standing === "todo" && !open) return <Skeleton className="h-4 w-20" />;
  const { icon: Icon, tone } =
    LOOK[row.answer ? "answer" : attentionIn(row) ? "account" : standing === "todo" || standing === "waiting" ? open!.readiness.kind : standing];
  const detail = standingDetail(row);
  return (
    <span className="flex items-start gap-1.5">
      <Icon aria-hidden="true" className={clsx("mt-0.5 size-4 shrink-0", tone)} />
      <span className="min-w-0">
        <span className="block whitespace-nowrap">{standingLabel(row)}</span>
        {detail ? <span title={detail} className="block truncate text-small text-ink-3 @max-[60rem]:hidden">{detail}</span> : null}
      </span>
    </span>
  );
}

/**
 * Holds the place of a sentence that is still being worked out with one of the
 * usual length, so it breaks into as many lines at any width.
 */
export const Unread = ({ children }: { children: string }) => (
  <span aria-hidden="true" className="rounded-tag bg-line/80 box-decoration-clone text-transparent select-none">
    {children}
  </span>
);

/** "Today", "Tomorrow", "2 days late", "Fri, Jan 15", "Mar 4, 2025, passed". Null when they gave no date. */
export function needLabel(open: OpenOrder, now: Date): { words: string; late: boolean } | null {
  const needBy = open.result.header.needBy?.value;
  if (!needBy) return null;
  const days = daysLeft(open, now);
  if (days === null) return { words: `${dayLabel(needBy, now)}, passed`, late: false };
  if (days === 0) return { words: "Today", late: false };
  if (days === 1) return { words: "Tomorrow", late: false };
  if (days === -1) return { words: "Yesterday", late: true };
  if (days < 0) return { words: `${-days} days late`, late: true };
  return { words: dayLabel(needBy, now), late: false };
}

