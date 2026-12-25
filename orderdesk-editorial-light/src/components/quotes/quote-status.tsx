"use client";

import { ChevronDown, Ellipsis } from "lucide-react";
import { useState, type ReactNode } from "react";
import { Badge, Button, Menu, type MenuItem, type Tone } from "@/components/ui";
import { orderPo } from "@/lib/export/acceptance";
import { daysBetween, plural, shortDate } from "@/lib/format";
import { isReleased, QUOTE_STATUS_LABEL, quoteStatus } from "@/lib/quotes";
import { useDesk } from "@/lib/store";
import type { Quote, QuoteStatus } from "@/lib/types";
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
function standing(quote: Quote, status: QuoteStatus, now: Date, canRevise: boolean): string {
  const until = shortDate(quote.validUntil);
  const left = daysBetween(now, quote.validUntil);
  const holds = `Prices hold through ${until}, ${left === 0 ? "the last day" : `${plural(left, "more day", "more days")}`}.`;
  switch (status) {
    case "open":
      return `The customer has not seen it yet. ${holds}`;
    case "sent": {
      const sent = last(quote, "sent")!;
      return `Sent ${shortDate(sent.at)} by ${sent.by}. ${holds}`;
    }
    case "expired":
      return `Prices held through ${until}. ${canRevise ? "Revise it to give it a new date." : "To give it a new date, quote the request again."}`;
    case "won": {
      const po = orderPo(quote);
      const order = `Won ${shortDate(last(quote, "won")!.at)}${po ? ` on PO ${po}` : ", no PO number yet"}.`;
      const released = last(quote, "released");
      return isReleased(quote)
        ? `${order} Written to an ERP file ${shortDate(released!.at)}.`
        : `${order} Next, save the ERP file.`;
    }
    case "lost":
      return `Lost ${shortDate(last(quote, "lost")!.at)}. ${last(quote, "lost")!.note ?? "No reason was given."}`;
  }
}

type Task = "email" | "won" | "lost";

/** Where the quote stands and the next thing to do about it. */
export function QuoteNextStep({ quote, now }: { quote: Quote; now: Date }) {
  const [task, setTask] = useState<Task | null>(null);
  const request = useRequest(quote);
  const openRequest = useOpenRequest();
  const status = quoteStatus(quote, now);
  const close = () => setTask(null);

  const revise = () => {
    if (!request) return;
    useDesk.getState().revise(request.id);
    openRequest(request);
  };

  const email = (primary: boolean, label = "Email it") => (
    <Button key="email" variant={primary ? "primary" : "secondary"} onClick={() => setTask("email")}>
      {label}
    </Button>
  );
  const won = (primary: boolean) => (
    <Button key="won" variant={primary ? "primary" : "secondary"} onClick={() => setTask("won")}>
      Mark as won
    </Button>
  );
  const reviseButton = (primary: boolean) =>
    request ? (
      <Button key="revise" variant={primary ? "primary" : "secondary"} onClick={revise}>
        Revise
      </Button>
    ) : null;

  const steps: Record<QuoteStatus, ReactNode[]> = {
    open: [
      email(true),
      <Button key="sent" onClick={() => markSent([quote])}>
        Mark as sent
      </Button>,
    ],
    sent: [
      won(true),
      <Button key="lost" onClick={() => setTask("lost")}>
        Mark as lost
      </Button>,
    ],
    expired: [reviseButton(true), won(!request)],
    won: [reviseButton(false)],
    lost: [reviseButton(false)],
  };

  const rest: (MenuItem | false)[] = [
    status !== "open" && { label: "Email it again", onSelect: () => setTask("email") },
    status !== "won" && status !== "sent" && status !== "expired" && { label: "Mark as won", onSelect: () => setTask("won") },
    status !== "lost" && status !== "sent" && { label: "Mark as lost", onSelect: () => setTask("lost") },
    (status === "open" || status === "sent") && {
      label: "Revise",
      hint: request
        ? "Opens the order again. This quote stands until you approve the new one."
        : "The request is no longer in this browser.",
      disabled: !request,
      divided: true,
      onSelect: revise,
    },
  ];

  const next = steps[status].filter(Boolean);

  return (
    <div>
      <p className="text-body text-pretty text-ink-2">{standing(quote, status, now, request != null)}</p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {next}
        <Menu
          label="More to do with this quote"
          icon={next.length > 0 ? <Ellipsis className="size-4" /> : undefined}
          items={rest.filter((item) => item !== false)}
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
