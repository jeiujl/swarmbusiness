"use client";

import { Bookmark, Check, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button, Field, IconButton, Popover, TextInput, toast } from "@/components/ui";
import { count } from "@/lib/format";
import type { InboxRow } from "@/lib/inbox";
import {
  asQuery,
  BUILT_IN_VIEWS,
  fromQuery,
  visibleRows,
  type FilterContext,
  type InboxFilters,
} from "@/lib/inbox-filters";
import { useDesk, type SavedView } from "@/lib/store";
import type { Change } from "./toolbar";

interface Props {
  rows: InboxRow[];
  filters: InboxFilters;
  ctx: FilterContext;
  change: Change;
}

const isShown = (view: SavedView, filters: InboxFilters) => asQuery(fromQuery(view.query)) === asQuery(filters);

/** Sets of filters by name: three that ship with the desk, and the ones this person saved. */
export function ViewsButton(props: Props) {
  const saved = useDesk((s) => s.views);
  const current = [...BUILT_IN_VIEWS, ...saved].find((view) => isShown(view, props.filters));
  return (
    <Popover
      label="Views"
      align="end"
      variant="quiet"
      size="sm"
      panelClassName="w-72! p-1.5"
      trigger={
        <>
          <Bookmark aria-hidden="true" className="size-3.5" />
          <span className="max-w-32 truncate">{current?.name ?? "Views"}</span>
        </>
      }
    >
      {(close) => <Panel {...props} saved={saved} current={current} onDone={close} />}
    </Popover>
  );
}

function Panel({
  rows,
  filters,
  ctx,
  change,
  saved,
  current,
  onDone,
}: Props & { saved: SavedView[]; current?: SavedView; onDone: () => void }) {
  const query = asQuery(filters);
  const row = (view: SavedView, own: boolean) => (
    <li key={view.id} className="group flex items-center rounded-control hover:bg-well">
      <button
        type="button"
        aria-current={view === current ? "true" : undefined}
        onClick={() => {
          change(fromQuery(view.query));
          onDone();
        }}
        className="flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-control px-2.5 text-left touch:min-h-10"
      >
        <span className="min-w-0 flex-1 truncate">{view.name}</span>
        {view === current ? <Check aria-hidden="true" className="size-4 shrink-0" /> : null}
        <span className="text-ink-3">{count(visibleRows(rows, fromQuery(view.query), ctx).length)}</span>
      </button>
      {own ? (
        <IconButton
          label={`Delete ${view.name}`}
          icon={<Trash2 className="size-3.5" />}
          onClick={() => {
            const { removeView, saveView } = useDesk.getState();
            removeView(view.id);
            toast({
              title: `View "${view.name}" deleted`,
              tone: "neutral",
              action: { label: "Undo", run: () => saveView(view) },
            });
          }}
        />
      ) : null}
    </li>
  );

  return (
    <>
      <ul>{BUILT_IN_VIEWS.map((view) => row(view, false))}</ul>
      {saved.length > 0 ? (
        <ul className="mt-1.5 border-t border-line pt-1.5">{saved.map((view) => row(view, true))}</ul>
      ) : null}
      <div className="mt-1.5 border-t border-line px-2.5 pt-3 pb-2">
        {query === "" || current ? (
          <p className="text-small text-ink-3">
            {current ? "You are looking at this view now." : "Set some filters, then save them here under a name."}
          </p>
        ) : (
          <SaveForm query={query} onDone={onDone} />
        )}
      </div>
    </>
  );
}

function SaveForm({ query, onDone }: { query: string; onDone: () => void }) {
  const [name, setName] = useState("");
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const trimmed = name.trim();
        if (!trimmed) return;
        useDesk.getState().saveView({ id: `view-${Date.now()}`, name: trimmed, query });
        toast({ title: `View "${trimmed}" saved`, body: "It stays in this browser." });
        onDone();
      }}
    >
      <Field label="Save these filters as">
        {(id) => (
          <span className="flex gap-2">
            <TextInput
              id={id}
              value={name}
              maxLength={40}
              autoComplete="off"
              placeholder="Monday contractors"
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" aria-disabled={name.trim() === "" || undefined}>
              Save
            </Button>
          </span>
        )}
      </Field>
    </form>
  );
}
