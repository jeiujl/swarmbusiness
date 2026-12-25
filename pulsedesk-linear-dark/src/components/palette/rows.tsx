"use client";

import { Command as Cmdk } from "cmdk";
import { Check } from "lucide-react";
import type { ReactNode } from "react";
import { ResponseTime, StageBadge } from "@/components/lead";
import { Avatar, Kbd } from "@/components/ui";
import { choiceLabel } from "@/lib/query";
import { useVertical } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { cn } from "@/lib/utils";
import type { Command } from "./commands";
import { type ContactField, splitMatches } from "./search";

export function Group({ heading, children }: { heading: string; children: ReactNode }) {
  return (
    <Cmdk.Group
      heading={heading}
      className="px-1.5 pb-1.5 **:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:text-ink-3"
    >
      {children}
    </Cmdk.Group>
  );
}

export function Row({
  id,
  onSelect,
  className,
  children,
}: {
  id: string;
  onSelect: () => void;
  className?: string;
  children: ReactNode;
}) {
  return (
    <Cmdk.Item
      value={id}
      onSelect={onSelect}
      className={cn(
        "flex h-9 scroll-my-9 items-center gap-2.5 rounded-md px-2 text-sm select-none data-[selected=true]:bg-selected pointer-coarse:h-12 pointer-coarse:text-base",
        className,
      )}
    >
      {children}
    </Cmdk.Item>
  );
}

export function CommandRow({
  command,
  current = false,
  onSelect,
}: {
  command: Command;
  /** The choice already in effect. */
  current?: boolean;
  onSelect: () => void;
}) {
  const { icon: Icon, page, shortcut, title } = command;
  return (
    <Row id={command.id} onSelect={onSelect}>
      {Icon && <Icon aria-hidden className="size-4 shrink-0 text-ink-2" strokeWidth={1.75} />}
      <span className="min-w-0 flex-1 truncate">
        {title}
        {page && "…"}
      </span>
      {current && (
        <>
          <span className="sr-only">Current</span>
          <Check aria-hidden className="size-4 shrink-0" strokeWidth={1.75} />
        </>
      )}
      {shortcut && <Kbd keys={shortcut} />}
    </Row>
  );
}

/** What the search found, or what they need when nothing in particular did. */
function Detail({ lead, field, query }: { lead: Lead; field: ContactField; query: string }) {
  const text = field === "name" ? lead.need : (lead[field] ?? lead.need);
  return (
    <span className={cn("truncate text-ink-3", field === "phone" && "num")}>
      {splitMatches(text, query).map((run, i) =>
        i % 2 === 1 ? (
          <span key={i} className="text-ink">
            {run}
          </span>
        ) : (
          run
        ),
      )}
    </span>
  );
}

export function ContactRow({
  lead,
  field = "name",
  query = "",
  onSelect,
}: {
  lead: Lead;
  field?: ContactField;
  query?: string;
  onSelect: () => void;
}) {
  const vertical = useVertical();
  return (
    <Row id={lead.id} onSelect={onSelect} className="pointer-coarse:h-14">
      <Avatar name={lead.name} size="sm" className="max-md:size-7 max-md:text-2xs" />
      <span className="flex min-w-0 flex-1 gap-2.5 max-md:flex-col max-md:gap-0">
        <span className="shrink-0 truncate font-medium max-md:text-base md:max-w-44">
          {lead.name}
        </span>
        <Detail lead={lead} field={field} query={query} />
      </span>
      <span className="flex shrink-0 items-center gap-3 max-md:flex-col max-md:items-end max-md:gap-0">
        {lead.kind === "lead" ? (
          <StageBadge stage={lead.stage} className="max-w-36 text-ink-2" />
        ) : (
          <span className="text-sm text-ink-3">{choiceLabel("kind", lead.kind, vertical)}</span>
        )}
        <ResponseTime lead={lead} className="justify-end md:min-w-22" />
      </span>
    </Row>
  );
}
