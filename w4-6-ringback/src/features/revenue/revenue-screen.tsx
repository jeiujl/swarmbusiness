"use client";

import { FileText } from "lucide-react";
import { Suspense, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/shell/page-header";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Panel } from "@/components/ui/panel";
import { money } from "@/lib/format";
import { DEFAULT_PERIOD, USUAL_PERIODS, type ReportPeriod } from "@/lib/period";
import { useCalls, useDemoDay, useHydrated, useSettings } from "@/store";
import { BlankControl, DashboardBlanks } from "./blanks";
import {
  AfterHoursPanel,
  EndingsPanel,
  KindsPanel,
  OverTimePanel,
  SpeedPanel,
  WeekPanel,
} from "./charts";
import { HeadlinePanel } from "./headline-panel";
import { HowCounted } from "./how-counted";
import { GRID, SPANS } from "./layout";
import { PeriodControl } from "./period-control";
import { usePeriod, withPeriod } from "./use-period";
import { revenueView } from "./view";

export function RevenueScreen() {
  const hydrated = useHydrated();
  return <Suspense fallback={<Loading />}>{hydrated ? <Dashboard /> : <Loading />}</Suspense>;
}

function Header({ actions }: { actions: ReactNode }) {
  return (
    <PageHeader
      title="Recovered revenue"
      description="What came back from the calls nobody picked up."
      actions={actions}
    />
  );
}

function ReportLink({ days }: { days: ReportPeriod }) {
  return (
    <ButtonLink href={withPeriod("/report", days)} icon={FileText}>
      Monthly report
    </ButtonLink>
  );
}

function Loading() {
  return (
    <>
      <Header
        actions={
          <>
            <BlankControl>
              <PeriodControl value={DEFAULT_PERIOD} offered={USUAL_PERIODS} />
            </BlankControl>
            <BlankControl>
              <ReportLink days={DEFAULT_PERIOD} />
            </BlankControl>
          </>
        }
      />
      <DashboardBlanks />
    </>
  );
}

function Dashboard() {
  const calls = useCalls();
  const opening = useSettings();
  const today = useDemoDay();
  const { days, offered, choose } = usePeriod(calls, today);
  const [changed, setChanged] = useState(false);
  const view = useMemo(
    () => revenueView({ calls, opening, days, today }),
    [calls, opening, days, today],
  );

  return (
    <>
      <Header
        actions={
          <>
            <PeriodControl
              value={days}
              offered={offered}
              onChange={(picked) => {
                setChanged(true);
                choose(picked);
              }}
            />
            <ReportLink days={days} />
          </>
        }
      />
      {/* Silent until the period changes: the page itself is read out when it opens. */}
      <p role="status" className="sr-only">
        {changed && `${money(view.metrics.revenue)} recovered in the last ${days} days.`}
      </p>
      {view.quiet ? (
        <Panel>
          <EmptyState
            title={`No missed calls in the last ${days} days`}
            action={
              <ButtonLink href="/" variant="primary">
                Open the simulator
              </ButtonLink>
            }
          >
            When nobody picks up, the call lands here along with what came of it. Play one in the
            simulator to see it happen.
          </EmptyState>
        </Panel>
      ) : (
        <div className={GRID}>
          <div className={SPANS.headline}>
            <HeadlinePanel {...view} />
          </div>
          <OverTimePanel {...view} className={SPANS.overTime} />
          <AfterHoursPanel {...view} className={SPANS.afterHours} />
          <KindsPanel {...view} className={SPANS.kinds} />
          <WeekPanel {...view} className={SPANS.week} />
          <EndingsPanel {...view} className={SPANS.endings} />
          <SpeedPanel {...view} className={SPANS.speed} />
          <HowCounted className={SPANS.counted} />
        </div>
      )}
    </>
  );
}
