"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { DatasetError } from "@/components/brief/dataset-error";
import { Disclosure, useMediaQuery } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { sortRows, summarizeRows, type RankedRow } from "@/lib/report/leaderboard-view";
import { useCityModel, useDataStore } from "@/lib/state";
import { USE_IDS } from "@/lib/types";
import { EmptyResult, NoStorefronts } from "./empty-result";
import { FilterPanel } from "./filter-panel";
import { FilterStrip } from "./filter-strip";
import { LeaderboardList } from "./leaderboard-list";
import { useLeaderboardStore } from "./leaderboard-store";
import { LeaderboardTable } from "./leaderboard-table";
import { LeaderboardToolbar } from "./leaderboard-toolbar";
import { rowKey } from "./row-parts";
import { BlankRows, RunFailed, RunProgress } from "./run-progress";
import { useCitywideRun } from "./use-citywide-run";
import { useLeaderboard, type LeaderboardData } from "./use-leaderboard";
import { usePrinting } from "./use-printing";

/** Every vacant storefront ranked by its best business type. */
export function LeaderboardScreen() {
  const model = useCityModel();
  const error = useDataStore((state) => state.error);

  useEffect(() => {
    void useLeaderboardStore.persist.rehydrate();
  }, []);

  if (error) return <DatasetError message={error} />;
  if (!model) {
    return (
      <>
        <Heading summary="Loading the city model" />
        <BlankRows />
      </>
    );
  }
  return <Leaderboard model={model} />;
}

function Leaderboard({ model }: { model: CityModel }) {
  const printing = usePrinting();
  /* Paper gets the table whatever its width, because the browser scales it down to fit. */
  const compact = useMediaQuery("(max-width: 79.99rem)") && !printing;
  const data = useLeaderboard(model);
  const { done, failed, retry } = useCitywideRun(model);
  const total = model.dataset.vacancies.length;
  const everything = useMemo(() => summarizeRows(data.ranked), [data.ranked]);
  const selection = useMemo(() => summarizeRows(data.shown), [data.shown]);

  if (failed || !done || total === 0) {
    return (
      <>
        <Heading
          summary={`Testing ${format.integer(USE_IDS.length)} business types in ${format.plural(total, "storefront")}`}
        />
        {failed ? <RunFailed onRetry={retry} /> : total === 0 ? <NoStorefronts /> : <RunProgress />}
      </>
    );
  }
  const summary =
    selection.storefronts > 0
      ? selection
      : { ...everything, text: `Without filters, ${lowerFirst(everything.text)}` };
  return (
    <>
      <Heading summary={summary.text} caveat={summary.caveat}>
        <Method model={model} listed={everything.storefronts} compact={compact} />
      </Heading>
      <Results model={model} data={data} compact={compact} printing={printing} />
    </>
  );
}

function lowerFirst(text: string): string {
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function Heading({
  summary,
  caveat,
  children,
}: {
  summary: string;
  caveat?: string | null;
  children?: ReactNode;
}) {
  return (
    <header className="grid gap-x-16 gap-y-2 px-4 pt-5 pb-1 xl:grid-cols-[minmax(0,1fr)_25rem] xl:items-end xl:px-6 xl:pt-6 xl:pb-4">
      <div className="max-w-180">
        <h1 className="text-heading xl:text-display">Opportunity leaderboard</h1>
        {/* As tall as the longest summary, so the filters below stay put while someone types. */}
        <div className="mt-1.5 min-h-30 sm:min-h-17">
          <p className="text-body sm:text-lead">{summary}</p>
          {caveat ? <p className="mt-1 text-caption text-ink-3">{caveat}</p> : null}
        </div>
      </div>
      {children}
    </header>
  );
}

/** How the ranking was made, and why it can be shorter than the dataset. */
function Method({
  model,
  listed,
  compact,
}: {
  model: CityModel;
  listed: number;
  compact: boolean;
}) {
  const total = model.dataset.vacancies.length;
  const { fitWeight } = model.assumptions.opportunity;
  const run = `Simulated ${format.plural(total, "storefront")}`;
  const unlisted = total - listed;
  const note = [
    `Each was tested with ${format.integer(USE_IDS.length)} business types.`,
    unlisted > 0
      ? `Not listed: ${format.integer(unlisted)} where size or zoning rules out every type.`
      : "",
    `The opportunity score is ${format.percent(fitWeight)} fit with the storefront and ${format.percent(1 - fitWeight)} what the neighborhood is missing. All figures are modeled.`,
  ]
    .filter(Boolean)
    .join(" ");

  if (!compact) {
    return (
      <p className="text-caption text-ink-2">
        {run}. {note}
      </p>
    );
  }
  return (
    <Disclosure title={run} className="border-b-0">
      <p className="text-caption text-ink-2">{note}</p>
    </Disclosure>
  );
}

function Results({
  model,
  data,
  compact,
  printing,
}: {
  model: CityModel;
  data: LeaderboardData;
  compact: boolean;
  printing: boolean;
}) {
  const scope = useLeaderboardStore((state) => state.scope);
  const sort = useLeaderboardStore((state) => state.sort);
  const { ranked, shown } = data;
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const pickedRows = useMemo(
    () =>
      picked.size > 0
        ? sortRows(
            ranked.filter((row) => picked.has(rowKey(row))),
            sort,
          )
        : [],
    [ranked, picked, sort],
  );
  const pick = useCallback((row: RankedRow, on: boolean) => {
    setPicked((current) => {
      const next = new Set(current);
      if (on) next.add(rowKey(row));
      else next.delete(rowKey(row));
      return next;
    });
  }, []);

  const list = { rows: shown, scope, picked, onPick: pick };
  return (
    <>
      {compact ? <FilterPanel data={data} /> : <FilterStrip data={data} />}
      <StartOfList>
        <LeaderboardToolbar
          model={model}
          data={data}
          picked={pickedRows}
          onClearPicked={() => setPicked(new Set())}
        />
        {shown.length === 0 ? (
          <EmptyResult data={data} scope={scope} />
        ) : compact ? (
          <LeaderboardList {...list} />
        ) : (
          <LeaderboardTable {...list} complete={printing} />
        )}
      </StartOfList>
    </>
  );
}

/** Goes back to the first row when the order or the filters change further down the page. */
function StartOfList({ children }: { children: ReactNode }) {
  const start = useRef<HTMLDivElement>(null);
  useEffect(
    () =>
      useLeaderboardStore.subscribe(() => {
        const element = start.current;
        if (element && element.getBoundingClientRect().top < 0) element.scrollIntoView();
      }),
    [],
  );
  return (
    <div ref={start} className="scroll-mt-12 max-xl:scroll-mt-16">
      {children}
    </div>
  );
}
