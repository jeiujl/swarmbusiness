"use client";

import { SlidersHorizontal } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { CityMap } from "@/components/map/city-map";
import { useRunPhase } from "@/components/map/run-store";
import { NeighborhoodPanel } from "@/components/neighborhood/neighborhood-panel";
import { Button, useMediaQuery } from "@/components/ui";
import { VacancyPanel } from "@/components/vacancy/vacancy-panel";
import type { CityModel } from "@/lib/engine";
import { useCityModel, useDataStore, useSelection } from "@/lib/state";
import { BottomSheet } from "./bottom-sheet";
import { CityOverview } from "./city-overview";
import { MapSettings, MapSettingsDialog } from "./map-settings";
import { PlaceSearch } from "./place-search";
import { RunActions, RunResults, RunStatus } from "./run-controls";
import { sheetHeights, type SheetLevel } from "./sheet-levels";
import { SidePanel } from "./side-panel";
import { FailedSheet, LoadingSheet } from "./studio-states";
import { useSelectionInUrl } from "./use-selection-in-url";

/** What the search field covers of the map where there is no rail, in pixels. */
const SEARCH_ROOM = 60;

/** The map studio: controls on the left, the sheet in the middle, what you selected on the right. */
export function Studio() {
  const model = useCityModel();
  const failed = useDataStore((state) => state.status === "error");
  useSelectionInUrl(model);
  return (
    <div className="relative flex h-[calc(100dvh-var(--header))] min-h-90 overflow-clip">
      <h1 className="sr-only">City map</h1>
      {failed ? <FailedSheet /> : model ? <Workspace model={model} /> : <LoadingSheet />}
    </div>
  );
}

function Workspace({ model }: { model: CityModel }) {
  const phone = useMediaQuery("(max-width: 47.99rem)");
  const compact = useMediaQuery("(max-width: 63.99rem)");
  const { neighborhood, vacancy } = useSelection();
  const [settings, setSettings] = useState(false);
  /* A selection raises the panel on a phone far enough to read it. */
  const selected = vacancy?.id ?? neighborhood?.id ?? "";
  const [level, setLevel] = useState<SheetLevel>(selected ? "half" : "peek");
  const [shown, setShown] = useState(selected);
  if (shown !== selected) {
    setShown(selected);
    setLevel(selected ? "half" : "peek");
  }

  const area = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setAvailable(entry.contentRect.height));
    observer.observe(area.current!);
    return () => observer.disconnect();
  }, []);

  const heights = sheetHeights(available);
  const details = vacancy ? (
    <VacancyPanel key={vacancy.id} model={model} vacancy={vacancy} />
  ) : neighborhood ? (
    <NeighborhoodPanel key={neighborhood.id} model={model} neighborhood={neighborhood} />
  ) : (
    <Overview model={model} compact={compact} />
  );

  return (
    <>
      {compact ? null : (
        <section
          aria-label="Map controls"
          className="flex w-62.5 shrink-0 flex-col border-r border-rule-strong"
        >
          <PlaceSearch model={model} className="mx-4 mt-4.5" />
          <div className="scroll-quiet min-h-0 flex-1 overflow-y-auto px-4 pt-5 pb-5">
            <MapSettings model={model} />
          </div>
          <div className="border-t px-4 pt-3.5 pb-4">
            <RunActions model={model} />
          </div>
        </section>
      )}
      <div ref={area} className="relative min-w-0 flex-1">
        <CityMap
          model={model}
          insets={{
            top: compact ? SEARCH_ROOM : 0,
            bottom: phone ? heights[level === "full" ? "half" : level] : 0,
          }}
        />
        {compact ? (
          <>
            <div className="absolute inset-x-2 top-2 z-20 flex gap-2 md:inset-x-7 md:top-7">
              <PlaceSearch model={model} className="flex-1 shadow-lift md:max-w-90" />
              <Button
                aria-label="Map settings"
                className="h-auto bg-raised shadow-lift hover:bg-sunk"
                onClick={() => setSettings(true)}
              >
                <SlidersHorizontal size={16} aria-hidden="true" />
                <span className="max-md:hidden">Map settings</span>
              </Button>
            </div>
            <MapSettingsDialog model={model} open={settings} onClose={() => setSettings(false)} />
          </>
        ) : null}
      </div>
      {phone ? (
        available > 0 ? (
          <BottomSheet level={level} onLevel={setLevel} heights={heights} contentKey={selected}>
            {details}
          </BottomSheet>
        ) : null
      ) : (
        <SidePanel contentKey={selected} wide={selected !== ""}>
          {details}
        </SidePanel>
      )}
      <RunStatus model={model} />
      <p role="status" className="sr-only">
        {vacancy || neighborhood ? `${(vacancy?.address ?? neighborhood?.name) || ""} opened` : ""}
      </p>
    </>
  );
}

/** Without the rail, the results of the run stand here instead. */
function Overview({ model, compact }: { model: CityModel; compact: boolean }) {
  const phase = useRunPhase();
  if (compact && (phase === "sweeping" || phase === "shown")) {
    return (
      <RunResults model={model} className="px-5 pt-5 pb-8 max-md:pt-1">
        <RunActions model={model} />
      </RunResults>
    );
  }
  return <CityOverview model={model} />;
}
