"use client";

import clsx from "clsx";
import { CirclePlay, Inbox, MailX, UserRound, X } from "lucide-react";
import { FLOATING_BAR } from "@/components/shell/floating-bar";
import { Button, IconButton, Menu, toast } from "@/components/ui";
import { PEOPLE } from "@/data/company";
import { money, plural } from "@/lib/format";
import type { InboxRow } from "@/lib/inbox";
import { undoable, useDesk } from "@/lib/store";

const ids = (rows: InboxRow[]) => rows.map((row) => row.id);

/** Hands requests to a rep, with a way back. */
export function assignTo(rows: InboxRow[], personId: string) {
  const { name } = PEOPLE.find((person) => person.id === personId)!;
  const undo = undoable(ids(rows), () => useDesk.getState().assign(ids(rows), personId));
  toast({
    title: `${plural(rows.length, "request")} assigned to ${name}`,
    action: { label: "Undo", run: undo },
  });
}

/** Takes messages out of the queue, or puts them back. Quoted ones stay where they are. */
export function setAside(rows: InboxRow[], aside: boolean) {
  const open = rows.filter((row) => row.standing !== "approved");
  const undo = undoable(ids(open), () => useDesk.getState().setAside(ids(open), aside));
  toast({
    title: aside
      ? `${plural(open.length, "message")} set aside`
      : `${plural(open.length, "message")} back in the queue`,
    body: aside ? "Find them again under Set aside." : undefined,
    action: { label: "Undo", run: undo },
  });
}

/** What can be done with the requests that are ticked. Floats over the end of the list. */
export function SelectionBar({
  rows,
  onRun,
  onClear,
}: {
  rows: InboxRow[];
  onRun: () => void;
  onClear: () => void;
}) {
  const total = rows.reduce((sum, { open }) => sum + (open?.order.totals.total ?? 0), 0);
  const runnable = rows.filter((row) => row.standing === "todo").length;
  const unfiled = rows.filter((row) => row.standing !== "approved").length;
  const allAside = rows.every((row) => row.standing === "aside");
  const owner = rows.every((row) => row.owner === rows[0].owner) ? rows[0].owner : null;

  return (
    <div data-floating-bar className={clsx(FLOATING_BAR, "z-1")}>
      <div
        role="group"
        aria-label="Selected requests"
        className="pointer-events-auto flex max-w-full animate-pop flex-wrap items-center gap-1.5 rounded-panel bg-paper py-1.5 pr-1.5 pl-4 shadow-pop"
      >
        <p role="status" className="mr-3">
          <span className="font-medium">{rows.length} selected</span>
          {total > 0 ? <span className="text-ink-2">, {money(total)}</span> : null}
        </p>
        <Button
          variant="primary"
          size="sm"
          icon={<CirclePlay className="size-3.5" />}
          disabled={runnable === 0}
          onClick={onRun}
        >
          Run
        </Button>
        <Menu
          label="Assign to"
          size="sm"
          align="start"
          items={PEOPLE.filter((person) => person.role === "rep").map((person) => ({
            label: person.name,
            checked: person.id === owner,
            onSelect: () => {
              assignTo(rows, person.id);
              onClear();
            },
          }))}
        >
          <UserRound aria-hidden="true" className="size-3.5" />
          Assign to
        </Menu>
        <Button
          size="sm"
          icon={allAside ? <Inbox className="size-3.5" /> : <MailX className="size-3.5" />}
          disabled={unfiled === 0}
          onClick={() => {
            setAside(rows, !allAside);
            onClear();
          }}
        >
          {allAside ? "Put back" : "Not a request"}
        </Button>
        <IconButton label="Clear" keys="escape" icon={<X className="size-4" />} onClick={onClear} />
      </div>
    </div>
  );
}
