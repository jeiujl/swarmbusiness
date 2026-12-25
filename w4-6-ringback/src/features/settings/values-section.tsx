"use client";

import { useMemo } from "react";
import { ButtonLink } from "@/components/ui/button";
import { NumberInput } from "@/components/ui/inputs";
import { Stat } from "@/components/ui/stat";
import { cn } from "@/lib/cn";
import { count, money, plural } from "@/lib/format";
import { summarize } from "@/lib/metrics";
import { SETTINGS_LIMITS } from "@/lib/settings";
import { revenueByIssue } from "@/lib/settings-effects";
import { useDesk } from "./desk";
import { SectionPanel, SplitBody } from "./section-panel";

const COLUMNS =
  "grid grid-cols-[minmax(0,1fr)_6rem_5rem] items-center gap-x-2.5 @md:grid-cols-[minmax(0,1fr)_6.5rem_5rem] @md:gap-x-3";

export function ValuesSection() {
  return (
    <SectionPanel section="values">
      <SplitBody effect={<ValuesEffect />}>
        <PriceList />
      </SplitBody>
    </SectionPanel>
  );
}

function PriceList() {
  const { settings, shop, month, change } = useDesk();
  const rows = useMemo(() => revenueByIssue(month, shop.trade), [month, shop.trade]);

  return (
    <>
      <div aria-hidden="true" className={cn(COLUMNS, "pb-1.5 text-sm text-muted")}>
        <span>Job</span>
        <span>Demo estimate</span>
        <span className="text-right whitespace-nowrap">Last 30 days</span>
      </div>
      <ul className="border-t border-line">
        {rows.map(({ issue, booked, revenue }) => (
          <li key={issue.id} className={cn(COLUMNS, "border-b border-line py-1.5")}>
            <span className="min-w-0">
              <span className="block text-balance">{issue.label}</span>
              <span className="block text-sm text-muted">
                {booked === 0 ? "None recovered" : `${count(booked)} recovered`}
              </span>
            </span>
            <NumberInput
              aria-label={`${issue.label}, demo estimate`}
              prefix="$"
              max={SETTINGS_LIMITS.jobValue}
              value={settings.jobValues[issue.id] ?? issue.defaultValue}
              onChange={(value) =>
                change((current) => ({
                  ...current,
                  jobValues: { ...current.jobValues, [issue.id]: value },
                }))
              }
            />
            <span
              className={cn(
                "text-right tabular-nums",
                booked === 0 ? "text-muted" : "font-semibold",
              )}
            >
              {money(revenue)}
            </span>
          </li>
        ))}
      </ul>
    </>
  );
}

function ValuesEffect() {
  const { month, monthBefore, changed } = useDesk();
  const now = useMemo(() => summarize(month), [month]);
  const isChanged = changed.includes("values");
  const before = useMemo(
    () => (isChanged ? summarize(monthBefore("values")).revenue : now.revenue),
    [isChanged, monthBefore, now.revenue],
  );
  const difference = now.revenue - before;

  return (
    <div className="@3xl:sticky @3xl:top-[calc(var(--console-h)+1.25rem)]">
      <Stat
        size="lg"
        value={money(now.revenue)}
        label={`recovered in the last 30 days, from ${plural(now.booked, "booked job")}`}
        detail="Demo estimate, at the prices on this list."
      />
      {difference !== 0 && (
        <Stat
          className="mt-4"
          value={`${difference > 0 ? "+" : "−"}${money(Math.abs(difference))}`}
          label={`against the original prices, which made it ${money(before)}`}
        />
      )}
      <p className="mt-4 text-muted">
        The board, the revenue page and the report all use these prices. RingBack also quotes from
        them when a caller asks what a job costs.
      </p>
      <ButtonLink href="/revenue" className="mt-4">
        See revenue
      </ButtonLink>
    </div>
  );
}
