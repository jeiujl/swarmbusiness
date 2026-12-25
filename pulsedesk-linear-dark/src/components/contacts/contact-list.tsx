"use client";

import { ArrowDownWideNarrow, CalendarClock } from "lucide-react";
import { memo } from "react";
import {
  CONSENT,
  ContactLink,
  kindLabel,
  LeadValue,
  NeedsPerson,
  ResponseTime,
  StageBadge,
  TimeAgo,
  visitLabel,
} from "@/components/lead";
import {
  Button,
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from "@/components/ui";
import { useNow } from "@/lib/hooks";
import type { Sort } from "@/lib/query";
import { useVertical } from "@/lib/store";
import type { Lead } from "@/lib/types";
import { cn } from "@/lib/utils";
import { type ContactRow, sortChoices, whereabouts } from "./contact-rows";
import { Tags } from "./tags";

function NextVisit({ at }: { at: number }) {
  return (
    <span className="flex items-center gap-1.5 text-xs text-ink-2">
      <CalendarClock aria-hidden className="size-3.5 shrink-0" strokeWidth={1.75} />
      {visitLabel(at, useNow())}
    </span>
  );
}

/** The one thing to know next about them. */
function NextThing({ lead, visitAt }: ContactRow) {
  if (lead.needsHuman) return <NeedsPerson reason={lead.needsHuman} className="text-xs" />;
  if (lead.kind !== "lead") return null;
  if (lead.stage === "lost") return <span className="text-xs text-ink-3">{lead.lostReason}</span>;
  return visitAt === null ? null : <NextVisit at={visitAt} />;
}

/*
 * One grid, two arrangements. On a phone the facts stack under the need; from a tablet
 * up they stand in columns beside it.
 */
const GRID =
  "grid grid-cols-[auto_auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-1 px-4 py-3 md:grid-cols-[minmax(0,1fr)_10.5rem_6.5rem_7rem] md:gap-x-4 md:gap-y-0.5 md:px-6 md:py-2.5";

const Item = memo(function Item({ lead, visitAt }: { lead: Lead; visitAt: number | null }) {
  const { lexicon } = useVertical();
  const isLead = lead.kind === "lead";
  const consent = CONSENT[lead.textConsent];
  const place = whereabouts(lead);
  return (
    <li>
      <ContactLink
        leadId={lead.id}
        data-testid={`contact-row-${lead.id}`}
        className={cn(GRID, "-outline-offset-2 hover:bg-hover active:bg-selected")}
      >
        <span className="col-span-3 flex min-w-0 items-center gap-2 md:col-span-1">
          <span className="truncate text-base font-medium md:text-sm">{lead.name}</span>
          <Tags tags={lead.tags} />
        </span>
        <TimeAgo
          at={lead.lastActivityAt}
          className="text-right text-xs text-ink-3 md:col-start-4 md:row-start-1"
        />
        <span className="col-span-full line-clamp-2 text-ink-2 md:col-span-1 md:row-start-2">
          {lead.need}
        </span>
        <span className="md:col-start-2 md:row-start-1">
          {isLead ? (
            <StageBadge stage={lead.stage} className="flex" />
          ) : (
            <span className="whitespace-nowrap text-ink-2">{kindLabel(lead.kind, lexicon)}</span>
          )}
        </span>
        <span className="md:col-start-3 md:row-start-1 md:text-right">
          {(lead.value > 0 || (isLead && lead.stage !== "lost")) && (
            <LeadValue lead={lead.value > 0 ? { value: lead.value } : lead} />
          )}
        </span>
        <ResponseTime
          lead={lead}
          className="col-span-2 justify-self-end md:col-span-1 md:col-start-4 md:row-start-2"
        />
        <span className="col-span-full empty:hidden md:col-span-2 md:col-start-2 md:row-span-2 md:row-start-2 md:self-start md:pt-0.5">
          <NextThing lead={lead} visitAt={visitAt} />
        </span>
        <span className="col-span-full flex flex-wrap gap-x-3 text-xs text-ink-3 md:col-span-1 md:row-start-3">
          <span className="num">{lead.phone}</span>
          {!consent.allowed && <span>{consent.label}</span>}
          {place && <span className="truncate">{place}</span>}
        </span>
      </ContactLink>
    </li>
  );
});

/** The same facts as the table, stacked for a narrow screen. */
export function ContactList({ rows }: { rows: ContactRow[] }) {
  return (
    <ul className="-mx-4 divide-y border-y md:-mx-6">
      {rows.map(({ lead, visitAt }) => (
        <Item key={lead.id} lead={lead} visitAt={visitAt} />
      ))}
    </ul>
  );
}

/** Stands in for the table's headings. */
export function SortMenu({ sort, onSort }: { sort: Sort; onSort: (sort: Sort) => void }) {
  const choices = sortChoices(useVertical().lexicon.valueLabel);
  const current = choices.find(
    (choice) => choice.sort.key === sort.key && choice.sort.direction === sort.direction,
  );
  return (
    <Menu>
      <MenuTrigger asChild>
        <Button variant="ghost" size="sm" icon={ArrowDownWideNarrow}>
          <span className="sr-only">Sort by </span>
          {current?.label ?? "Sort"}
        </Button>
      </MenuTrigger>
      <MenuContent align="end">
        <MenuRadioGroup
          value={current?.label}
          onValueChange={(label) => {
            const choice = choices.find((option) => option.label === label);
            if (choice) onSort(choice.sort);
          }}
        >
          {choices.map(({ label }) => (
            <MenuRadioItem key={label} value={label}>
              {label}
            </MenuRadioItem>
          ))}
        </MenuRadioGroup>
      </MenuContent>
    </Menu>
  );
}
