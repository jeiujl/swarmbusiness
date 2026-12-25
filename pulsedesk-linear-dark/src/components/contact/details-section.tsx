"use client";

import type { ReactNode } from "react";
import { SourceLabel, undoable, URGENCY_LABELS } from "@/components/lead";
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
  toast,
} from "@/components/ui";
import { clock, dayLabel } from "@/lib/format";
import { useNow } from "@/lib/hooks";
import { useBusiness, useFill, usePulse, useVertical } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { Section } from "./section";

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="col-span-2 grid grid-cols-subgrid border-t py-1.5 first:border-t-0">
      <dt className="text-ink-3">{label}</dt>
      <dd className="min-w-0 break-words">{children}</dd>
    </div>
  );
}

function Assignee({ lead }: { lead: Lead }) {
  const { team } = useVertical();
  const current = team.find(({ id }) => id === lead.assigneeId);
  const assign = (assigneeId: string) => {
    if (assigneeId === lead.assigneeId) return;
    const putBack = undoable(lead.id, () => usePulse.getState().updateLead(lead.id, { assigneeId }));
    toast({
      title: `Assigned to ${team.find(({ id }) => id === assigneeId)?.name}`,
      description: lead.name,
      action: { label: "Undo", onClick: putBack },
    });
  };
  return (
    <Menu>
      <MenuTrigger
        className="-my-1 rounded-sm py-1 text-left underline decoration-line-strong underline-offset-3 hover:decoration-ink-2 pointer-coarse:-my-2.5 pointer-coarse:py-2.5"
        aria-label={`Assigned to ${current?.name ?? "nobody"}. Change`}
      >
        {current?.name ?? "Nobody yet"}
      </MenuTrigger>
      <MenuContent>
        <MenuRadioGroup value={lead.assigneeId} onValueChange={assign}>
          {team.map(({ id, name, role }) => (
            <MenuRadioItem key={id} value={id}>
              <span className="min-w-0 truncate">{name}</span>
              <span className="truncate text-xs text-ink-3">{role}</span>
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}

/** The facts that matter once in a while. */
export function DetailsSection({ lead }: { lead: Lead }) {
  const { agentName } = useBusiness();
  const fill = useFill();
  const now = useNow();
  return (
    <Section title="Details">
      <dl className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-x-3">
        <Fact label="Email">
          {lead.email || <span className="text-ink-3">None yet</span>}
        </Fact>
        <Fact label="Address">
          {lead.address ? (
            fill(lead.address, lead)
          ) : (
            <span className="text-ink-3">Only the city, {lead.city}</span>
          )}
        </Fact>
        <Fact label="Came in by">
          <SourceLabel source={lead.source} className="text-ink" />
        </Fact>
        <Fact label="First contact">
          {dayLabel(lead.createdAt, now)} at {clock(lead.createdAt)}
          {lead.afterHours && <span className="block text-xs text-ink-3">Outside office hours</span>}
        </Fact>
        <Fact label="First reply by">
          {lead.answeredBy === "ai" && `${agentName}, AI`}
          {lead.answeredBy === "human" && "Your team"}
          {lead.answeredBy === null && "Nobody yet"}
        </Fact>
        {lead.kind === "lead" && (
          <Fact label="Urgency">{URGENCY_LABELS[lead.urgency]}</Fact>
        )}
        {lead.language === "es" && <Fact label="Language">Spanish</Fact>}
        <Fact label="Assigned to">
          <Assignee lead={lead} />
        </Fact>
      </dl>
      {lead.simulated && (
        <p className="text-xs text-ink-3">Made by the simulator, so only this browser has it.</p>
      )}
    </Section>
  );
}
