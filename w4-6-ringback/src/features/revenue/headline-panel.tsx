import Link from "next/link";
import { RecoveryFunnel } from "@/components/track/recovery-funnel";
import { Panel } from "@/components/ui/panel";
import { Stat } from "@/components/ui/stat";
import { callsHref } from "@/lib/call-filters";
import { money, plural } from "@/lib/format";
import type { RevenueView } from "./view";

/** The answer to "what did this get me?", and the calls it came out of. */
export function HeadlinePanel({ days, metrics, before, funnel }: RevenueView) {
  return (
    <Panel aria-labelledby="recovered">
      <h2 id="recovered" className="sr-only">
        What came back
      </h2>
      <div className="flex flex-col gap-5 p-4 md:flex-row md:justify-between md:gap-8 md:p-6">
        <div className="min-w-0">
          <Stat
            size="lg"
            value={money(metrics.revenue)}
            label={
              <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                recovered in the last {days} days
                <span className="rounded-xs bg-steel-100 px-2 py-0.5 text-sm">Demo estimate</span>
              </span>
            }
          />
          <p className="mt-4 max-w-[58ch] text-md">
            <strong className="font-semibold">{plural(metrics.booked, "job")}</strong> booked from{" "}
            <strong className="font-semibold">
              {plural(metrics.conversations, "recovered conversation")}
            </strong>
            , out of{" "}
            <strong className="font-semibold">{plural(metrics.missed, "missed call")}</strong>.
          </p>
          {before && (
            <p className="mt-1 text-muted">
              The {days} days before brought back {money(before.revenue)} from{" "}
              {plural(before.booked, "job")}.
            </p>
          )}
        </div>
        <div className="border-line max-md:border-t max-md:pt-4 md:w-52 md:shrink-0 md:border-l md:pl-6 lg:w-72 lg:pl-8">
          <Stat
            value={money(metrics.quotedValue)}
            label={
              metrics.quoted > 0 ? `in ${plural(metrics.quoted, "open quote")}` : "in open quotes"
            }
            detail={
              metrics.quoted > 0 ? "Not counted until they book." : "Nobody is deciding right now."
            }
          />
          {metrics.quoted > 0 && (
            <Link
              href={callsHref({ period: { days }, outcomes: ["quote_sent"] })}
              className="tap-target mt-2 inline-block font-medium text-hivis-700 underline underline-offset-2"
            >
              See who is deciding
            </Link>
          )}
        </div>
      </div>
      <div className="border-t border-line p-4 md:px-6 md:py-5">
        <RecoveryFunnel counts={funnel.counts} notes={funnel.notes} />
      </div>
    </Panel>
  );
}
