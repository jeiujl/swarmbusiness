"use client";

import { useMemo } from "react";
import { SIMULATE_LABELS, useSimulate } from "@/components/shell/use-simulate";
import { Button, Page } from "@/components/ui";
import { useMediaQuery, useNow } from "@/lib/hooks";
import { getKpis, getResponseSamples } from "@/lib/metrics";
import { useBusiness, useUi, useVertical, useWorkspace } from "@/lib/store";
import { cn } from "@/lib/utils";
import { ChartCard } from "./chart-card";
import { ComingUp } from "./coming-up";
import { comparison, headline, hourLabel } from "./headline";
import { closedShare, hourShares, leadsComeIn } from "./hours";
import { HoursChart, HoursTable } from "./hours-chart";
import { KpiRow } from "./kpi-row";
import { NeedsYou } from "./needs-you";
import { ResponseStrip } from "./response-strip";
import { ResponseTable } from "./response-table";
import { newestSimulated, simulatedPart } from "./simulated";
import { median } from "./strip-geometry";

/**
 * On a shared screen everything has to stand clear of the presenter's bar. The page is one
 * column of that height, and what does not fit whole wraps into a second one, out of sight:
 * the gap between the two is wider than the padding that would otherwise show its edge.
 */
const STAGE =
  "min-h-(--stage-h) justify-center-safe py-3 [--stage-h:calc(100dvh-var(--dock-h))] md:py-4 xl:h-(--stage-h) xl:flex-wrap xl:gap-x-20 xl:overflow-x-hidden";

/**
 * On a phone the strip comes first: it has both numbers of the sentence in it. The height
 * is either far more than the sentence needs or below zero, so it shows whole or not at all.
 */
const SENTENCE_ON_STAGE = "max-md:max-h-[calc((var(--stage-h)-27rem)*999)] max-md:overflow-hidden";

/** Below this a laptop browser has no room for the largest type above the presenter's bar. */
const TALL = "(min-height: 44rem)";

export function OverviewView() {
  const vertical = useVertical();
  const workspace = useWorkspace();
  const business = useBusiness();
  const now = useNow();
  const simulate = useSimulate();
  const presenting = useUi((state) => state.presenting);
  const isTall = useMediaQuery(TALL);

  const samples = useMemo(() => {
    const withLeads = getResponseSamples(vertical, workspace).map((sample) => ({
      ...sample,
      lead: sample.leadId ? workspace.leads[sample.leadId] : undefined,
    }));
    const arrival = ({ lead }: (typeof withLeads)[number]) => lead?.createdAt ?? 0;
    return {
      now: withLeads
        .filter(({ group }) => group === "now")
        .toSorted((a, b) => arrival(a) - arrival(b)),
      before: withLeads.filter(({ group }) => group === "before"),
    };
  }, [vertical, workspace]);

  const kpis = getKpis(vertical, workspace, now);
  const typicalNowMs = kpis.find(({ key }) => key === "response")?.value ?? 0;
  const typicalBeforeMs = median(samples.before.map(({ ms }) => ms));
  const today = headline(Object.values(workspace.leads), business, now);
  const { openHour, closeHour } = business;
  const hours = hourShares(vertical.benchmarks.leadsByHour, business);
  const { monthlyLeads } = vertical.benchmarks;

  return (
    /* A presentation starts from the charts, whatever was open as a table before. */
    <Page key={`${vertical.id} ${presenting}`} className={cn(presenting && STAGE)}>
      <div className="flex w-full flex-col gap-5">
        <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
          <div className="min-w-0 flex-1 basis-[30rem]">
            {presenting && (
              <p className="mb-1 text-lg wrap-anywhere text-ink-2">
                {business.name}{" "}
                <span className="whitespace-nowrap text-ink-3">with sample data</span>
              </p>
            )}
            <div className={cn(presenting && SENTENCE_ON_STAGE)}>
              <h1 className="text-xl font-semibold text-balance md:text-2xl">
                {(presenting && comparison(typicalBeforeMs, typicalNowMs)) || today}
              </h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 max-sm:w-full" data-present="hide">
            <Button variant="primary" hotkey="m" onClick={() => simulate("missed_call")}>
              {SIMULATE_LABELS.missed_call}
            </Button>
            <Button hotkey="w" onClick={() => simulate("web_lead")}>
              {SIMULATE_LABELS.web_lead}
            </Button>
          </div>
        </header>

        <ChartCard
          id="response-strip"
          title={presenting ? "Each dot is one lead and how long it waited" : "First response"}
          subject="first response"
          isBareOnPhone={presenting}
          description={
            presenting
              ? undefined
              : "Each dot is one lead and how long it waited, now and before PulseDesk."
          }
          chart={
            <ResponseStrip
              {...samples}
              typicalNowMs={typicalNowMs}
              typicalBeforeMs={typicalBeforeMs}
              newest={newestSimulated(workspace)}
              large={presenting && isTall}
            />
          }
          table={<ResponseTable {...samples} />}
        />
      </div>

      <KpiRow
        kpis={kpis}
        simulated={simulatedPart(vertical, workspace, now)}
        className={cn(presenting && "max-xl:hidden")}
      />

      {!presenting && (
        <>
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            <NeedsYou />
            <ComingUp />
          </div>
          <ChartCard
            id="leads-by-hour"
            title={`${leadsComeIn(closedShare(hours))} while the office is closed`}
            subject="leads by hour"
            description={`Closed before ${hourLabel(openHour)} and from ${hourLabel(closeHour)}. Each bar is the share of a month's leads that arrive in that hour.`}
            chart={<HoursChart hours={hours} monthlyLeads={monthlyLeads} />}
            table={<HoursTable hours={hours} monthlyLeads={monthlyLeads} />}
          />
        </>
      )}
    </Page>
  );
}
