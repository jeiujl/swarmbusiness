"use client";

import { useParams } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { MiniMap } from "@/components/map/mini-map";
import { useBasemap } from "@/components/map/use-basemap";
import { cn } from "@/components/ui";
import type { CityModel } from "@/lib/engine";
import { buildBrief } from "@/lib/report/brief-model";
import { useCityModel, useDataStore, useSimulation } from "@/lib/state";
import type { Vacancy } from "@/lib/types";
import { BriefControls } from "./brief-controls";
import { BriefSheet } from "./brief-sheet";
import { useBriefStore } from "./brief-store";
import { DatasetError } from "./dataset-error";
import { SheetPaper } from "./sheet-paper";
import { UnknownStorefront } from "./unknown-storefront";
import { useToday } from "./use-today";

/** One storefront's brief: a sheet of paper on the desk, with its controls beside it. */
export function BriefScreen() {
  const vacancyId = useVacancyId();
  const model = useCityModel();
  const error = useDataStore((state) => state.error);

  useEffect(() => {
    void useBriefStore.persist.rehydrate();
  }, []);

  if (error) return <DatasetError title="The brief could not be drawn" message={error} />;
  if (!model) return <BriefLoading />;
  const vacancy = model.vacancyById.get(vacancyId);
  if (!vacancy) return <UnknownStorefront model={model} vacancyId={vacancyId} />;
  return <Brief model={model} vacancy={vacancy} />;
}

/**
 * The id in the address, read in the browser so that a brief opens without asking the server. Kept
 * from the first render: a page that was left stays mounted, and would read the next page's address.
 */
function useVacancyId(): string {
  const params = useParams<{ vacancyId: string }>();
  const [vacancyId] = useState(() => decodeURIComponent(params.vacancyId));
  return vacancyId;
}

function Brief({ model, vacancy }: { model: CityModel; vacancy: Vacancy }) {
  const preparedFor = useBriefStore((state) => state.preparedFor[vacancy.id]);
  const preparedBy = useBriefStore((state) => state.preparedBy);
  const note = useBriefStore((state) => state.notes[vacancy.id]);
  const date = useToday() ?? undefined;
  const simulation = useSimulation(vacancy.id);
  const layers = useBasemap();
  const brief = useMemo(
    () =>
      buildBrief(model, vacancy.id, {
        preparedFor,
        preparedBy,
        note,
        date,
        simulation,
      }),
    [model, vacancy.id, preparedFor, preparedBy, note, date, simulation],
  );
  useDocumentTitle(brief?.documentTitle);
  if (!brief) return null;

  return (
    <Desk controls={<BriefControls model={model} vacancy={vacancy} />}>
      <BriefSheet
        brief={brief}
        map={
          <MiniMap
            model={model}
            vacancy={vacancy}
            layers={layers}
            result={simulation?.uses.find((result) => result.use === brief.map.use)}
            radiusM={brief.map.radiusM}
            width={brief.map.width}
            height={brief.map.height}
            className="h-auto w-full"
          />
        }
      />
    </Desk>
  );
}

function Desk({ controls, children }: { controls?: ReactNode; children: ReactNode }) {
  return (
    <div
      className={cn(
        "flex flex-1 flex-col bg-sunk lg:flex-row print:block print:bg-none",
        /* The ruled cutting mat of a drafting table. */
        "bg-[linear-gradient(var(--rule-soft)_1px,transparent_1px),linear-gradient(90deg,var(--rule-soft)_1px,transparent_1px)] bg-size-[1.5rem_1.5rem] print:bg-transparent",
      )}
    >
      {controls}
      <div className="min-w-0 flex-1 p-2 xl:p-8 print:p-0">{children}</div>
    </div>
  );
}

/** A blank sheet, so the page does not jump when the figures arrive. */
export function BriefLoading() {
  return (
    <Desk>
      <SheetPaper label="Neighborhood Opportunity Brief">
        <p role="status" className="m-auto text-body text-ink-2">
          Loading the city model
        </p>
      </SheetPaper>
    </Desk>
  );
}

/** Browsers suggest the page title as the name of a saved PDF. */
function useDocumentTitle(title: string | undefined) {
  useEffect(() => {
    if (!title) return;
    const previous = document.title;
    document.title = title;
    return () => {
      if (document.title === title) document.title = previous;
    };
  }, [title]);
}
