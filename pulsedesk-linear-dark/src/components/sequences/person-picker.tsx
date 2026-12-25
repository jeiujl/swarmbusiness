"use client";

import { Command } from "cmdk";
import { Search } from "lucide-react";
import { type ReactNode, useMemo, useState } from "react";
import { Avatar, Dialog, DialogContent } from "@/components/ui";
import { useNow } from "@/lib/hooks";
import { EMPTY_QUERY, queryContext, runLeadQuery } from "@/lib/query";
import { useFill, useLeads, useVertical, useWorkspace } from "@/lib/store";
import type { Lead } from "@/lib/types";

/** More than anyone reads down. Typing finds the rest. */
const MOST = 50;

interface PersonGroup {
  heading: string;
  has: (lead: Lead) => boolean;
}

function Person({
  lead,
  note,
  isBlocked,
  onPick,
}: {
  lead: Lead;
  note: ReactNode;
  isBlocked: boolean;
  onPick: (lead: Lead) => void;
}) {
  const fill = useFill();
  return (
    <Command.Item
      value={lead.id}
      disabled={isBlocked}
      onSelect={() => onPick(lead)}
      className="flex min-h-11 scroll-my-8 items-center gap-3 rounded-md px-2 py-1.5 select-none data-[disabled=true]:text-ink-3 data-[selected=true]:bg-selected pointer-coarse:min-h-14"
    >
      <Avatar name={lead.name} size="sm" />
      <span className="min-w-0 flex-1">
        <span className="block truncate font-medium">{lead.name}</span>
        <span className="block truncate text-xs text-ink-3">{fill(lead.need, lead)}</span>
      </span>
      {note && <span className="max-w-[45%] shrink-0 truncate text-xs text-ink-3">{note}</span>}
    </Command.Item>
  );
}

/** Finds one person by name, phone, need or city. */
export function PersonPicker({
  title,
  description,
  open,
  onOpenChange,
  groups,
  noteOn,
  isBlocked,
  onPick,
}: {
  title: string;
  description?: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Tried in order; whoever fits none is left out. */
  groups: readonly PersonGroup[];
  /** What to know about somebody before picking them. */
  noteOn: (lead: Lead) => ReactNode;
  isBlocked?: (lead: Lead) => boolean;
  onPick: (lead: Lead) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {/* A steady height on a phone: a short list must not slide the search under the keyboard. */}
      <DialogContent title={title} description={description} className="h-[88dvh] md:h-auto">
        <Finder
          title={title}
          groups={groups}
          noteOn={noteOn}
          isBlocked={isBlocked}
          onPick={(lead) => {
            onOpenChange(false);
            onPick(lead);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

/** Lives only while the dialog is open, so it starts empty every time. */
function Finder({
  title,
  groups,
  noteOn,
  isBlocked = () => false,
  onPick,
}: Pick<
  Parameters<typeof PersonPicker>[0],
  "title" | "groups" | "noteOn" | "isBlocked" | "onPick"
>) {
  const vertical = useVertical();
  const workspace = useWorkspace();
  const leads = useLeads();
  const now = useNow();
  const [search, setSearch] = useState("");
  const found = useMemo(
    () =>
      runLeadQuery(leads, { ...EMPTY_QUERY, search }, queryContext(vertical, workspace, now)),
    [leads, search, vertical, workspace, now],
  );

  const left = new Set(found);
  const shown = groups.map(({ heading, has }) => {
    const people = [...left].filter(has);
    for (const lead of people) left.delete(lead);
    return { heading, people: people.slice(0, MOST) };
  });
  return (
    <Command label={title} shouldFilter={false} vimBindings={false} loop className="-m-4">
      {/* Browsers stick things inside the padding of the panel, so this goes up by as much. */}
      <div className="sticky -top-4 z-1 flex items-center gap-2.5 border-b bg-raised px-4">
        <Search aria-hidden className="size-4 shrink-0 text-ink-3" strokeWidth={1.75} />
        <Command.Input
          value={search}
          onValueChange={setSearch}
          placeholder="Name, phone, need or city"
          className="h-11 min-w-0 flex-1 bg-transparent text-sm outline-hidden placeholder:text-ink-3 focus-visible:outline-hidden pointer-coarse:h-12 pointer-coarse:text-lg"
        />
      </div>
      <Command.List className="p-2 md:min-h-64">
        <Command.Empty className="px-2 py-8 text-center text-ink-2">
          {`No match for "${search.trim()}"`}
        </Command.Empty>
        {shown.map(
          ({ heading, people }) =>
            people.length > 0 && (
              <Command.Group
                key={heading}
                heading={heading}
                className="pb-1.5 **:[[cmdk-group-heading]]:px-2 **:[[cmdk-group-heading]]:py-1.5 **:[[cmdk-group-heading]]:text-xs **:[[cmdk-group-heading]]:text-ink-3"
              >
                {people.map((lead) => (
                  <Person
                    key={lead.id}
                    lead={lead}
                    note={noteOn(lead)}
                    isBlocked={isBlocked(lead)}
                    onPick={onPick}
                  />
                ))}
              </Command.Group>
            ),
        )}
      </Command.List>
    </Command>
  );
}
