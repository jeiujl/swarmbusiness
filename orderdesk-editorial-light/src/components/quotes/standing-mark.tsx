import clsx from "clsx";
import { CalendarX, CircleCheck, CircleX, Hourglass, MailWarning, type LucideIcon } from "lucide-react";
import { orderPo, poWords } from "@/lib/export/acceptance";
import { dateLabel, daysBetween, plural } from "@/lib/format";
import { isReleased, QUOTE_STATUS_LABEL, quoteStatus } from "@/lib/quotes";
import type { Quote, QuoteStatus } from "@/lib/types";
import { revisionInHand } from "@/lib/versions";

const LOOK: Record<QuoteStatus, { icon: LucideIcon; tone: string }> = {
  open: { icon: MailWarning, tone: "text-check" },
  expired: { icon: CalendarX, tone: "text-check" },
  sent: { icon: Hourglass, tone: "text-ink-3" },
  won: { icon: CircleCheck, tone: "text-good" },
  lost: { icon: CircleX, tone: "text-ink-3" },
};

/** Days before a price runs out that are worth a call. */
const SOON = 5;

/** What is behind the word, short enough for a list. */
function detail(quote: Quote, status: QuoteStatus, now: Date): { words: string; urgent?: boolean } {
  switch (status) {
    case "open": {
      const theirs = revisionInHand(quote);
      if (theirs) return { words: `They have revision ${theirs}` };
      const days = daysBetween(quote.createdAt, now);
      return { words: days <= 0 ? "Approved today" : `For ${plural(days, "day")}` };
    }
    case "sent": {
      const left = daysBetween(now, quote.validUntil);
      return { words: left === 0 ? "Last day of its prices" : `${plural(left, "day")} left`, urgent: left <= SOON };
    }
    case "expired":
      return { words: `Since ${dateLabel(quote.validUntil, now)}` };
    case "won": {
      if (!isReleased(quote)) return { words: "No ERP file yet", urgent: true };
      const po = orderPo(quote);
      // Without a job, the number they sent the request with is already beside the quote's own.
      const isShown = !po || (po === quote.po && !quote.job);
      return { words: isShown ? "In the ERP file" : poWords(po) };
    }
    case "lost":
      return { words: quote.events.findLast((event) => event.kind === "lost")?.note ?? "No reason given" };
  }
}

/** Where a quote stands, as an icon and a word, with what is behind it on a second line. */
export function StandingMark({ quote, now }: { quote: Quote; now: Date }) {
  const status = quoteStatus(quote, now);
  const { icon: Icon, tone } = LOOK[status];
  const { words, urgent } = detail(quote, status, now);
  return (
    <span className="flex items-start gap-1.5">
      <Icon aria-hidden="true" className={clsx("mt-0.5 size-4 shrink-0", tone)} />
      <span className="min-w-0 @max-[60rem]:flex @max-[60rem]:items-baseline @max-[60rem]:gap-1.5">
        <span className="block whitespace-nowrap">{QUOTE_STATUS_LABEL[status]}</span>
        <span className={clsx("block truncate text-small", urgent ? "text-check" : "text-ink-3")} title={words}>
          {words}
        </span>
      </span>
    </span>
  );
}
