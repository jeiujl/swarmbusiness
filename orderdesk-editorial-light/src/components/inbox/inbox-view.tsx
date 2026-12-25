"use client";

import clsx from "clsx";
import { CirclePlay, FilterX, MailX, UserRound, UsersRound } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useMemo } from "react";
import { Button, EmptyState, LinkButton, Page, Skeleton } from "@/components/ui";
import { PEOPLE } from "@/data/company";
import { runCommand, useCommands, type Command } from "@/lib/commands";
import { plural } from "@/lib/format";
import { useFilters, useNow } from "@/lib/hooks";
import { isMine, rememberShown, runHref, useGoTo, useInbox, type InboxRow } from "@/lib/inbox";
import {
  BUILT_IN_VIEWS,
  cleared,
  fromQuery,
  INBOX_DEFAULTS,
  isNarrowed,
  visibleRows,
  type FilterContext,
  type InboxFilters,
} from "@/lib/inbox-filters";
import { useListKeys } from "@/lib/list";
import { useDesk, useMe, useQuotes } from "@/lib/store";
import { RequestTable } from "./request-table";
import { assignTo, SelectionBar, setAside } from "./selection-bar";
import { ROOM, Summary, SummaryLoading } from "./summary";
import { Toolbar, type Change } from "./toolbar";

const Actions = ({ run }: { run: boolean }) => (
  <>
    <Button onClick={() => runCommand("request.new")}>New request</Button>
    {run ? (
      <LinkButton href={runHref()} variant="primary" icon={<CirclePlay className="size-4" />}>
        Run everything that is new
      </LinkButton>
    ) : null}
  </>
);

/** What the server sends: the page at the size it will have. */
export const InboxLoading = () => (
  <Page
    title="Inbox"
    description={
      <span className={clsx("block", ROOM)}>
        <SummaryLoading />
      </span>
    }
    actions={<Actions run />}
  >
    <Opening />
  </Page>
);

export function InboxView() {
  const now = useNow();
  const me = useMe();
  const rows = useInbox();
  const quotes = useQuotes();
  const [filters, change] = useFilters(INBOX_DEFAULTS);
  const ctx = useMemo((): FilterContext | null => (now ? { me, now } : null), [me, now]);
  const news = ctx ? rows.filter((row) => row.standing === "todo" && isMine(row, me)).length : 0;

  return (
    <Page
      title="Inbox"
      description={<Summary rows={rows} ctx={ctx} quotes={quotes} onShow={(next) => change({ ...INBOX_DEFAULTS, ...next })} />}
      actions={<Actions run={news > 0 || !ctx} />}
    >
      {ctx ? <List rows={rows} filters={filters} ctx={ctx} change={change} /> : <Opening />}
    </Page>
  );
}

function List({
  rows,
  filters,
  ctx,
  change,
}: {
  rows: InboxRow[];
  filters: InboxFilters;
  ctx: FilterContext;
  change: Change;
}) {
  const router = useRouter();
  const goTo = useGoTo();
  const shown = useMemo(() => visibleRows(rows, filters, ctx), [rows, filters, ctx]);
  const ids = useMemo(() => shown.map((row) => row.id), [shown]);
  // Shown once it can be in its final order, so nothing moves under the pointer.
  const settled = rows.every((row) => row.standing !== "todo" || row.open);

  const list = useListKeys({ ids, noun: "requests", open: goTo, remember: "inbox" });
  const selected = useMemo(() => shown.filter((row) => list.isSelected(row.id)), [shown, list]);
  const run = () => {
    const todo = selected.filter((row) => row.standing === "todo");
    router.push(runHref(todo.map((row) => row.id)));
  };

  useEffect(() => {
    if (settled) rememberShown(ids);
  }, [ids, settled]);

  useCommands(useInboxCommands({ selected, filters, change, run, clear: list.clear, me: ctx.me }));

  const owners = new Set(shown.map((row) => row.owner));
  return (
    <>
      <Toolbar rows={rows} filters={filters} ctx={ctx} change={change} />
      <p role="status" className="sr-only">
        {settled ? `${plural(shown.length, "request")} shown` : "Reading the requests"}
      </p>
      {!settled ? (
        <Placeholder />
      ) : shown.length === 0 ? (
        <NothingShown filters={filters} change={change} />
      ) : (
        <div className="@container mt-2 -mx-2">
          <RequestTable
            rows={shown}
            filters={filters}
            now={ctx.now}
            list={list}
            showOwner={owners.size > 1 || !owners.has(ctx.me.id)}
            onSort={(sort) => change({ sort })}
          />
          {selected.length > 0 ? <SelectionBar rows={selected} onRun={run} onClear={list.clear} /> : null}
        </div>
      )}
    </>
  );
}

function NothingShown({ filters, change }: { filters: InboxFilters; change: Change }) {
  if (isNarrowed(filters)) {
    return (
      <EmptyState
        title="No requests match"
        action={<Button onClick={() => change(cleared(filters))}>Clear filters</Button>}
      >
        {filters.q ? `Nothing here has "${filters.q}" in it with these filters.` : "Try fewer filters, or another tab."}
      </EmptyState>
    );
  }
  switch (filters.state) {
    case "waiting":
      return (
        <EmptyState title="Nothing is waiting on a manager">
          An order comes here when someone asks to sell under the floor.
        </EmptyState>
      );
    case "aside":
      return (
        <EmptyState title="Nothing set aside">
          Select messages that are not requests, such as invoices and thank-you notes, and choose Not a request.
        </EmptyState>
      );
    case "approved":
      return <EmptyState title="Nothing approved yet">Orders come here when their quote is filed.</EmptyState>;
    default:
      return (
        <EmptyState
          title="All caught up"
          action={<Button onClick={() => change({ state: "approved" })}>Show what was approved</Button>}
        >
          New requests come in here. You can also paste one in.
        </EmptyState>
      );
  }
}

/** The list before it is read, at the size it will have. */
/** The controls and the list in outline, until the browser says who is looking and what day it is. */
const Opening = () => (
  <div aria-hidden="true">
    <Skeleton className="h-9 w-[34rem] max-w-full touch:h-10" />
    <Skeleton className="mt-3 h-8 w-[40rem] max-w-full touch:h-10" />
    <Placeholder />
  </div>
);

function Placeholder() {
  return (
    <div aria-hidden="true" className="mt-10 divide-y divide-line border-y border-line">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="flex h-14 items-center gap-6 px-2">
          <Skeleton className="size-4" />
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-4 flex-1" />
          <Skeleton className="h-4 w-20 max-md:hidden" />
          <Skeleton className="h-4 w-24 max-md:hidden" />
        </div>
      ))}
    </div>
  );
}

function useInboxCommands({
  selected,
  filters,
  change,
  run,
  clear,
  me,
}: {
  selected: InboxRow[];
  filters: InboxFilters;
  change: Change;
  run: () => void;
  clear: () => void;
  me: FilterContext["me"];
}): Command[] {
  const views = useDesk((s) => s.views);
  return useMemo(() => {
    const some = selected.length > 0;
    const them = plural(selected.length, "selected request");
    const everyone = filters.owner === "all" || (me.role === "manager" && filters.owner === "");
    const step = (id: string, label: string, more: Partial<Command> & Pick<Command, "run">): Command => ({
      id: `inbox.${id}`,
      label,
      group: "Inbox",
      ...more,
    });
    return [
      step("run", some ? `Run ${them}` : "Run everything that is new", { keys: "r", icon: CirclePlay, unlisted: !some, run }),
      ...(some
        ? [
            ...PEOPLE.filter((person) => person.role === "rep").map((person) =>
              step(`assign.${person.id}`, `Assign ${them} to ${person.name}`, {
                icon: UserRound,
                run: () => {
                  assignTo(selected, person.id);
                  clear();
                },
              }),
            ),
            step("aside", `Set ${them} aside as not a request`, {
              icon: MailX,
              run: () => {
                setAside(selected, true);
                clear();
              },
            }),
          ]
        : []),
      ...(isNarrowed(filters)
        ? [step("clear-filters", "Clear filters", { icon: FilterX, run: () => change(cleared(filters)) })]
        : []),
      ...(me.role === "rep"
        ? [
            step("owner", everyone ? "Show only my requests" : "Show everyone's requests", {
              icon: UsersRound,
              keywords: ["owner", "mine", "all"],
              run: () => change({ owner: everyone ? "" : "all" }),
            }),
          ]
        : []),
      ...[...BUILT_IN_VIEWS, ...views].map((view) =>
        step(`view.${view.id}`, `Show view: ${view.name}`, {
          keywords: ["filter", "saved"],
          run: () => change(fromQuery(view.query)),
        }),
      ),
    ];
  }, [selected, filters, change, run, clear, me, views]);
}
