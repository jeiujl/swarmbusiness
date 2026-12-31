"use client";

import { ChevronDown, CircleCheck, CircleX, Ellipsis, Mail, PencilLine, Send, type LucideIcon } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Badge, Button, LinkButton, Menu, type Tone } from "@/components/ui";
import { useCommands, type Command } from "@/lib/commands";
import { orderPo, poWords } from "@/lib/export/acceptance";
import { dateLabel, daysBetween, plural } from "@/lib/format";
import { erpFileReplaced, isLiveRelease, isReleased, QUOTE_STATUS_LABEL, quoteStatus } from "@/lib/quotes";
import { ended } from "@/lib/sentences";
import { useSettling } from "@/lib/settling";
import { useDesk } from "@/lib/store";
import type { Quote, QuoteStatus, SourceDoc } from "@/lib/types";
import { inHandOf, stillHave, versionAt, versionHref } from "@/lib/versions";
import { markSent, useOpenRequest, useRequest } from "./actions";
import { EmailDialog } from "./email-dialog";
import { LostDialog, WonDialog } from "./outcome-dialogs";

const TONE: Record<QuoteStatus, Tone> = {
  open: "check",
  expired: "check",
  sent: "neutral",
  won: "good",
  lost: "neutral",
};

export const StatusBadge = ({ status }: { status: QuoteStatus }) => (
  <Badge tone={TONE[status]}>{QUOTE_STATUS_LABEL[status]}</Badge>
);

const last = (quote: Quote, kind: string) => quote.events.findLast((event) => event.kind === kind);

/** One or two sentences: what has happened, and what that means today. */
function standing(versions: Quote[], status: QuoteStatus, now: Date, canRevise: boolean): string {
  const quote = versions[versions.length - 1];
  const day = (at: string) => dateLabel(at, now);
  const until = day(quote.validUntil);
  const left = daysBetween(now, quote.validUntil);
  const holds =
    left > 0 ? `Prices hold for ${plural(left, "more day", "more days")}, through ${until}.` : "Prices hold through today.";
  const replaced = erpFileReplaced(quote, now);
  const also = replaced ? ` ${replaced}` : "";
  switch (status) {
    case "open":
      return `${stillHave(versions, now) ?? "The customer has not seen it yet."} ${holds}${also}`;
    case "sent": {
      const sent = last(quote, "sent")!;
      return `Sent ${day(sent.at)} by ${sent.by}. ${holds}${also}`;
    }
    case "expired":
      return `Prices held through ${until}. ${canRevise ? "Revise it to give it a new date." : "To give it a new date, quote the request again."}${also}`;
    case "won": {
      const po = orderPo(quote);
      const order = `Won ${day(last(quote, "won")!.at)}${po ? ` on ${poWords(po)}` : ", no PO number yet"}.`;
      const released = last(quote, "released");
      return isReleased(quote)
        ? `${order} ${isLiveRelease(released!) ? "Written to the ERP" : "ERP file saved"} ${day(released!.at)}.`
        : `${order} Next, save the ERP file.${also}`;
    }
    case "lost": {
      const { at, note = "No reason was given" } = last(quote, "lost")!;
      return `Lost ${day(at)}. ${ended(note)}`;
    }
  }
}

/** What an earlier version is worth today: which one took its place, and whether it is the one the customer has. */
export function Replaced({ quote, versions, shown, now }: { quote: Quote; versions: Quote[]; shown: Quote; now: Date }) {
  const next = versionAt(versions, shown.revision + 1);
  const sent = last(shown, "sent");
  const isTheirs = inHandOf(versions) === shown;
  const theirs = isTheirs
    ? `This is the one they have${sent ? `, sent ${dateLabel(sent.at, now)}` : ""}.`
    : sent
      ? `It was sent ${dateLabel(sent.at, now)}.`
      : "The customer never got it.";
  return (
    <div>
      <p className="text-body text-pretty text-ink-2">
        {next ? `Revision\u00a0${next.revision} took its place on ${dateLabel(next.createdAt, now)}. ` : ""}
        {theirs}
      </p>
      <LinkButton href={versionHref(quote, quote)} variant="primary" className="mt-4">
        Open revision {quote.revision}
      </LinkButton>
    </div>
  );
}

/**
 * Marking a quote takes away the button that did it. The keyboard then goes to
 * the sentence that says where the quote stands now, not to the top of the page.
 */
function useFocusOnChange(status: QuoteStatus) {
  const target = useRef<HTMLParagraphElement>(null);
  const known = useRef(status);
  useEffect(() => {
    if (known.current === status) return;
    known.current = status;
    if (document.activeElement === document.body) target.current?.focus({ preventScroll: true });
  }, [status]);
  return target;
}

type Task = "email" | "won" | "lost";
type Step = Task | "sent" | "revise";

/** What to do next in each state, the likeliest first, and what else is possible. */
const STEPS: Record<QuoteStatus, { next: Step[]; more: Step[] }> = {
  open: { next: ["email", "sent"], more: ["won", "lost", "revise"] },
  sent: { next: ["won", "lost"], more: ["email", "revise"] },
  expired: { next: ["revise", "won"], more: ["email", "lost"] },
  won: { next: ["revise"], more: ["email", "lost"] },
  lost: { next: ["revise"], more: ["email", "won"] },
};

interface Action {
  label: string;
  run: () => void;
  icon: LucideIcon;
  /** Other words people type to find it. */
  keywords: string[];
  hint?: string;
  /** Why it cannot be done. */
  disabled?: string;
}

function useActions(quote: Quote, status: QuoteStatus, request: SourceDoc | null, start: (task: Task) => void) {
  const openRequest = useOpenRequest();
  return useMemo((): Record<Step, Action> => {
    return {
      email: {
        label: status === "open" ? "Email it" : "Email it again",
        run: () => start("email"),
        icon: Mail,
        keywords: ["send", "message"],
      },
      sent: { label: "Mark as sent", run: () => markSent([quote]), icon: Send, keywords: ["emailed"] },
      won: { label: "Mark as won", run: () => start("won"), icon: CircleCheck, keywords: ["accepted", "order", "po"] },
      lost: { label: "Mark as lost", run: () => start("lost"), icon: CircleX, keywords: ["declined", "reason"] },
      revise: {
        label: "Revise",
        run: () => {
          if (!request) return;
          useDesk.getState().revise(request.id);
          openRequest(request);
        },
        icon: PencilLine,
        keywords: ["edit", "change", "revision"],
        hint: "Opens the order again. This quote stands until you approve the new one.",
        disabled: request ? undefined : "The request is no longer in this browser.",
      },
    };
  }, [quote, status, request, start, openRequest]);
}

/** Where the quote stands and the next thing to do about it. */
export function QuoteNextStep({ quote, versions, now }: { quote: Quote; versions: Quote[]; now: Date }) {
  const [task, setTask] = useState<Task | null>(null);
  const request = useRequest(quote);
  const status = quoteStatus(quote, now);
  const sentence = useFocusOnChange(status);
  const actions = useActions(quote, status, request, setTask);
  const { next, more } = STEPS[status];
  const ready = next.filter((step) => !actions[step].disabled);
  // Once the customer has answered, the page has another main action, or none.
  const leads = status !== "won" && status !== "lost";
  const close = () => setTask(null);
  const settling = useSettling(status);

  useCommands(
    useMemo(
      (): Command[] =>
        [...next, ...more].map((step) => {
          const { label, run, icon, keywords, disabled } = actions[step];
          return { id: `quote.${step}`, label, group: "This quote", icon, keywords, disabled, run };
        }),
      [next, more, actions],
    ),
  );

  return (
    <div>
      <p ref={sentence} tabIndex={-1} className="rounded-tag text-body text-pretty text-ink-2">
        {standing(versions, status, now, request != null)}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2" {...settling}>
        {ready.map((step, i) => (
          <Button key={step} variant={leads && i === 0 ? "primary" : "secondary"} onClick={actions[step].run}>
            {actions[step].label}
          </Button>
        ))}
        <Menu
          label="More to do with this quote"
          icon={ready.length > 0 ? <Ellipsis className="size-4" /> : undefined}
          items={more.map((step) => {
            const { label, run, hint, disabled } = actions[step];
            return { label, hint: disabled ?? hint, disabled: disabled != null, divided: step === "revise", onSelect: run };
          })}
        >
          More
          <ChevronDown aria-hidden="true" className="-mr-1 size-4 opacity-70" />
        </Menu>
      </div>
      <EmailDialog quote={quote} open={task === "email"} onClose={close} />
      <WonDialog quote={quote} open={task === "won"} onClose={close} />
      <LostDialog quote={quote} open={task === "lost"} onClose={close} />
    </div>
  );
}
