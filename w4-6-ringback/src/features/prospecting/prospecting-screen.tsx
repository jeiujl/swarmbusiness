"use client";

import { Download } from "lucide-react";
import { Suspense, useMemo, useRef, useState } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { Button } from "@/components/ui/button";
import { Drawer } from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel, PanelHeader } from "@/components/ui/panel";
import type { SortState } from "@/components/ui/table";
import { toast } from "@/components/ui/toast";
import { buildProspects } from "@/data/prospects";
import { downloadFile } from "@/lib/download";
import {
  countProspectFilters,
  countStages,
  filterProspects,
  NO_PROSPECT_FILTERS,
  nextToContact,
  patchFor,
  prospectsCsv,
  prospectsFileName,
  rankProspects,
  sortProspects,
  summarizeProspects,
  type ProspectFilters,
  type ProspectOrder,
} from "@/lib/prospects";
import { useAgency, useDemoDay, useHydrated, useProspectPatches } from "@/store";
import { ListBlanks } from "./blanks";
import { CHANNEL_LABEL, composeMessage, draftFor } from "./drafts";
import { FindingStrip } from "./finding-strip";
import { ProspectDetails } from "./prospect-details";
import { ProspectFilterBar } from "./prospect-filters";
import { ProspectTable, type ProspectTableHandle } from "./prospect-table";
import { usePicked } from "./use-picked";
import { useWide } from "./use-wide";
import { TextButton } from "./text-button";
import { describeList, sayShop } from "./words";

/**
 * From 1280px on the details stand beside everything else, as tall as the window, so why to call and
 * what to say are in view before anybody scrolls. Below that they open in a drawer.
 */
const DESK =
  "xl:grid xl:grid-cols-[minmax(0,1fr)_23rem] xl:items-start xl:gap-3.5 min-[86rem]:grid-cols-[minmax(0,1.85fr)_minmax(0,1fr)]";

export function ProspectingScreen() {
  const hydrated = useHydrated();
  return <Suspense fallback={<Loading />}>{hydrated ? <Desk /> : <Loading />}</Suspense>;
}

function Header() {
  return <PageHeader title="Prospecting" description="Who to call next, why, and what to say." />;
}

/** How the test calls ended is the same on every demo day. Only the dates have to wait. */
function Loading() {
  const shops = useMemo(() => rankProspects(buildProspects("2026-01-01")), []);
  return (
    <div className={DESK}>
      <div className="min-w-0">
        <Header />
        <FindingStrip
          findings={summarizeProspects(shops)}
          listed={new Set(shops.map(({ id }) => id))}
        />
        <ListBlanks shops={shops} />
      </div>
    </div>
  );
}

function Desk() {
  const today = useDemoDay();
  const patches = useProspectPatches();
  const agency = useAgency();
  const wide = useWide();
  const { id, pick, close } = usePicked(wide);

  const [filters, setFilters] = useState<ProspectFilters>(NO_PROSPECT_FILTERS);
  const [sort, setSort] = useState<SortState<ProspectOrder>>({
    column: "score",
    direction: "desc",
  });
  const search = useRef<HTMLInputElement>(null);
  const table = useRef<ProspectTableHandle>(null);

  const ranked = useMemo(() => rankProspects(buildProspects(today)), [today]);
  const findings = useMemo(() => summarizeProspects(ranked), [ranked]);
  const listed = useMemo(
    () => sortProspects(filterProspects(ranked, filters, patches), sort.column, sort.direction),
    [ranked, filters, patches, sort],
  );

  // Settled once. Otherwise marking the first shop as contacted would pull it off the desk.
  const [first] = useState(() => nextToContact(ranked, patches)?.id);
  const find = (wanted: string | null | undefined) =>
    ranked.find((prospect) => prospect.id === wanted);
  const picked = find(id) ?? (wide ? find(first) : undefined);

  const changeFilters = (change: Partial<ProspectFilters>) => {
    const next = { ...filters, ...change };
    setFilters(next);
    if (!wide) return;
    // The details beside the list belong to a shop that is in it.
    const left = sortProspects(filterProspects(ranked, next, patches), sort.column, sort.direction);
    if (left[0] && !left.some((prospect) => prospect.id === picked?.id)) pick(left[0].id);
  };

  const download = () => {
    const rows = listed.map((prospect) => {
      const patch = patchFor(patches, prospect.id);
      const { channel, body } = draftFor(prospect, today);
      return {
        prospect,
        patch,
        messageType: CHANNEL_LABEL[channel],
        message: composeMessage(channel, patch.draft ?? body, agency),
      };
    });
    const city = ranked[0]?.city ?? "";
    downloadFile(prospectsFileName(city, today), prospectsCsv(rows), "text/csv;charset=utf-8");
    toast("CSV downloaded");
  };

  const details = picked && (
    <ProspectDetails
      key={picked.id}
      prospect={picked}
      total={ranked.length}
      patch={patchFor(patches, picked.id)}
      agency={agency}
      today={today}
    />
  );
  const filtered = countProspectFilters(filters) > 0;

  return (
    <div className={DESK}>
      <div className="min-w-0">
        <Header />
        <FindingStrip findings={findings} listed={new Set(listed.map((prospect) => prospect.id))} />
        <Panel aria-labelledby="shops">
          <PanelHeader id="shops" title="Fictional shops in Hamilton, Ontario">
            <p role="status" className="text-sm text-muted">
              {describeList(listed.length, ranked.length, filtered, sort)}
            </p>
            {filtered && (
              <TextButton
                onClick={(event) => {
                  changeFilters(NO_PROSPECT_FILTERS);
                  // The button goes away. A keyboard needs somewhere to go on from.
                  if (event.detail === 0) search.current?.focus();
                }}
                className="text-sm"
              >
                Clear filters
              </TextButton>
            )}
            <Button
              variant="quiet"
              icon={Download}
              disabled={listed.length === 0}
              onClick={download}
              className="-my-1 -mr-2"
            >
              {/* Narrow screens have room for the end of it. */}
              <span className="max-lg:sr-only">Download </span>CSV
            </Button>
          </PanelHeader>
          <ProspectFilterBar
            filters={filters}
            onChange={changeFilters}
            stageCounts={countStages(ranked, patches)}
            sort={sort}
            onSort={setSort}
            searchRef={search}
            onSearchKeyDown={(event) => {
              if (event.key !== "ArrowDown") return;
              event.preventDefault();
              table.current?.focus();
            }}
          />
          {listed.length === 0 ? (
            <EmptyState
              title="No shops match"
              action={
                <Button onClick={() => changeFilters(NO_PROSPECT_FILTERS)}>Clear filters</Button>
              }
            >
              All {ranked.length} shops come back when the filters are cleared.
            </EmptyState>
          ) : (
            <ProspectTable
              ref={table}
              prospects={listed}
              patches={patches}
              pickedId={picked?.id ?? null}
              followsKeys={wide}
              onPick={pick}
              sort={sort}
              onSort={setSort}
            />
          )}
        </Panel>
      </div>
      {wide && picked && (
        <Panel
          aria-labelledby="picked"
          className="sticky top-[calc(var(--console-h)+24px)] max-h-[calc(100dvh-var(--console-h)-48px)]"
        >
          <PanelHeader
            id="picked"
            title={picked.name}
            description={sayShop(picked)}
            className="shrink-0 md:px-5"
          />
          <div
            key={picked.id}
            className="scroll-thin min-h-0 flex-1 overflow-y-auto overscroll-contain"
          >
            {details}
          </div>
        </Panel>
      )}
      <Drawer
        open={!wide && picked !== undefined}
        onClose={close}
        title={picked?.name}
        description={picked && sayShop(picked)}
      >
        {details}
      </Drawer>
    </div>
  );
}
