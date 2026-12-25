"use client";

import { CalendarX, CircleX, CopyCheck, Hand, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { ContactLink, undoable } from "@/components/lead";
import { Button, toast } from "@/components/ui";
import { shortDate } from "@/lib/format";
import { useFill, usePulse, useVertical, useWorkspace } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { cn } from "@/lib/utils";

function Notice({
  icon: Icon,
  isUrgent = false,
  action,
  children,
}: {
  icon: LucideIcon;
  isUrgent?: boolean;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <li className="flex min-h-10 items-center gap-3 px-4 py-1.5 md:px-6">
      <Icon
        aria-hidden
        className={cn("size-4 shrink-0", isUrgent ? "text-waiting" : "text-ink-3")}
        strokeWidth={1.75}
      />
      <p className={cn("min-w-0 flex-1 text-pretty", isUrgent ? "text-waiting-ink" : "text-ink-2")}>
        {children}
      </p>
      {action}
    </li>
  );
}

const LINK =
  "rounded-xs font-medium text-ink underline decoration-line-strong underline-offset-3 hover:decoration-ink-2";

/** The same person under two names, whichever record is open. */
function useTwin(lead: Lead): Lead | undefined {
  const { leads } = useWorkspace();
  return lead.duplicateOf
    ? leads[lead.duplicateOf]
    : Object.values(leads).find(({ duplicateOf }) => duplicateOf === lead.id);
}

/** What someone has to know before they pick up the phone. Nothing is said when nothing is odd. */
export function Notices({ lead, onBook }: { lead: Lead; onBook: () => void }) {
  const { lexicon } = useVertical();
  const { appointments } = useWorkspace();
  const fill = useFill();
  const twin = useTwin(lead);

  const visits = appointments
    .filter(({ leadId, status }) => leadId === lead.id && status !== "cancelled")
    .sort((a, b) => b.startAt - a.startAt);
  const missed = visits[0]?.status === "no_show" && lead.stage !== "lost" ? visits[0] : undefined;

  const markDone = () => {
    const undo = undoable(lead.id, () =>
      usePulse.getState().updateLead(lead.id, { needsHuman: undefined }),
    );
    toast({
      title: "Marked done",
      description: lead.name,
      action: { label: "Undo", onClick: undo },
    });
  };

  const isQuiet = !lead.needsHuman && !twin && !missed && !(lead.stage === "lost" && lead.lostReason);
  if (isQuiet) return null;
  return (
    <ul aria-label="Good to know" className="divide-y border-b">
      {lead.needsHuman && (
        <Notice
          icon={Hand}
          isUrgent
          action={
            <Button size="sm" onClick={markDone}>
              Mark done
            </Button>
          }
        >
          <span className="sr-only">Needs a person: </span>
          {fill(lead.needsHuman, lead)}
        </Notice>
      )}
      {missed && (
        <Notice
          icon={CalendarX}
          action={
            <Button size="sm" onClick={onBook}>
              Book again
            </Button>
          }
        >
          Did not come to the {lexicon.booking} on {shortDate(missed.startAt)}.
        </Notice>
      )}
      {lead.stage === "lost" && lead.lostReason && (
        <Notice icon={CircleX}>Lost: {fill(lead.lostReason, lead)}</Notice>
      )}
      {twin && (
        <Notice icon={CopyCheck}>
          {lead.duplicateOf ? "Same person as " : "Also came in as "}
          <ContactLink leadId={twin.id} className={LINK}>
            {twin.name}
          </ContactLink>
          {lead.duplicateOf ? ". Keep the conversation on that record." : "."}
        </Notice>
      )}
    </ul>
  );
}
