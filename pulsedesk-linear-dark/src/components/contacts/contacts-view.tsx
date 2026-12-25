"use client";

import { Users } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { kindLabel, SearchField, useRememberList } from "@/components/lead";
import { useSimulate } from "@/components/shell/use-simulate";
import { Button, EmptyState, Page, PageHeader, Segmented } from "@/components/ui";
import { plural } from "@/lib/format";
import { useMediaQuery, useNow } from "@/lib/hooks";
import { useHotkeys } from "@/lib/hotkeys";
import { EMPTY_QUERY, isUnfiltered, queryContext, queryWords } from "@/lib/query";
import { useLeads, usePulse, useVertical, useWorkspace } from "@/lib/store";
import { CONTACT_KINDS } from "@/lib/types";
import { clamp } from "@/lib/utils";
import { ContactList, SortMenu } from "./contact-list";
import { type KindFilter, kindFilter, listContacts, withKind } from "./contact-rows";
import { ContactTable } from "./contact-table";
import { useUrlQuery } from "./use-url-query";

export function ContactsView() {
  const vertical = useVertical();
  const workspace = useWorkspace();
  const leads = useLeads();
  const now = useNow();
  const simulate = useSimulate();
  const isWide = useMediaQuery("(min-width: 70rem)");
  const searchBox = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);

  const [query, setQuery] = useUrlQuery();
  /* The address keeps the search tidy; the box keeps it as typed, spaces included. */
  const [search, setSearch] = useState(query.search);
  if (search.trim() !== query.search) setSearch(query.search);
  const searchFor = (text: string) => {
    setSearch(text);
    setQuery({ ...query, search: text });
  };
  const showEveryone = () => setQuery({ ...EMPTY_QUERY, sort: query.sort });

  /* Another industry is other people. The last search would only hide them. */
  useEffect(
    () =>
      usePulse.subscribe((state, before) => {
        if (state.verticalId !== before.verticalId) setQuery(EMPTY_QUERY);
      }),
    [setQuery],
  );

  const { rows, counts } = useMemo(
    () => listContacts(leads, query, queryContext(vertical, workspace, now)),
    [leads, query, vertical, workspace, now],
  );
  const kind = kindFilter(query);
  useRememberList(useMemo(() => rows.map(({ lead }) => lead.id), [rows]));

  const links = () => [...(list.current?.querySelectorAll<HTMLElement>("a") ?? [])];
  const walk = (step: number) => {
    const all = links();
    const at = all.findIndex((link) => link === document.activeElement);
    const next = at === -1 ? (step > 0 ? 0 : all.length - 1) : clamp(at + step, 0, all.length - 1);
    all[next]?.focus();
  };
  useHotkeys(
    {
      "/": () => searchBox.current?.focus(),
      j: () => walk(1),
      arrowdown: () => walk(1),
      k: () => walk(-1),
      arrowup: () => walk(-1),
      o: () => links().find((link) => link === document.activeElement)?.click(),
      escape: () => {
        if (!isUnfiltered(query)) showEveryone();
        else if (list.current?.contains(document.activeElement)) searchBox.current?.focus();
      },
    },
    {
      group: "Contacts",
      labels: {
        "/": "Search",
        j: "Next contact",
        k: "Previous contact",
        o: "Open the contact",
        escape: "Clear the search",
      },
    },
  );

  const kinds: { value: KindFilter; label: string }[] = [
    { value: "all", label: "All" },
    ...CONTACT_KINDS.map((value) => ({
      value,
      label: kindLabel(value, vertical.lexicon, "many"),
    })),
  ];
  const kindName = kinds.find(({ value }) => value === kind)?.label;

  return (
    <Page wide className="max-w-[88rem] gap-4">
      <PageHeader
        title="Contacts"
        className="items-center"
        actions={
          !isWide &&
          leads.length > 0 && (
            <SortMenu sort={query.sort} onSort={(sort) => setQuery({ ...query, sort })} />
          )
        }
      />
      {leads.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No contacts yet"
          body="Everyone who calls, texts or fills in a form shows up here."
          action={
            <Button onClick={() => simulate("missed_call")}>Simulate missed call</Button>
          }
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <SearchField
              inputRef={searchBox}
              label="Search contacts"
              placeholder="Name, phone, need or city"
              hotkey="/"
              value={search}
              onValueChange={searchFor}
              onEnterList={() => links()[0]?.focus()}
              className="w-full sm:w-72"
            />
            <Segmented
              label="Kind of contact"
              value={kind}
              onValueChange={(next) => setQuery(withKind(query, next))}
              options={kinds.map(({ value, label }) => ({
                value,
                label: (
                  <>
                    {/* Four of these have to fit across a phone. */}
                    {value === "customer" ? (
                      <>
                        <span className="sm:hidden">Existing</span>
                        <span className="max-sm:hidden">{label}</span>
                      </>
                    ) : (
                      label
                    )}
                    <span className="text-ink-3 tabular-nums">{counts[value]}</span>
                  </>
                ),
              }))}
            />
          </div>
          <p role="status" className="sr-only">
            {plural(rows.length, "contact")}
          </p>
          <div ref={list}>
            {rows.length === 0 ? (
              <EmptyState
                title={
                  search.trim()
                    ? `No match for "${search.trim()}"`
                    : `No contacts where ${queryWords(query, vertical)}`
                }
                body={
                  counts.all > 0
                    ? `Not under ${kindName}. ${plural(counts.all, "other contact")} would fit.`
                    : "Try a name, a phone number, a city or what they need."
                }
                action={
                  counts.all > 0 ? (
                    <Button onClick={() => setQuery(withKind(query, "all"))}>
                      Look in all contacts
                    </Button>
                  ) : (
                    <Button onClick={showEveryone}>Show all contacts</Button>
                  )
                }
              />
            ) : isWide ? (
              <ContactTable
                rows={rows}
                sort={query.sort}
                onSort={(sort) => setQuery({ ...query, sort })}
              />
            ) : (
              <ContactList rows={rows} />
            )}
          </div>
        </>
      )}
    </Page>
  );
}
