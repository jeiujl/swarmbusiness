import type { ReactNode } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/cn";
import { GRID, SPANS } from "./layout";

/** A blank exactly as large as the control inside it, which nobody can see or reach yet. */
export function BlankControl({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="rounded-md bg-blank *:invisible">
      {children}
    </div>
  );
}

/** Heights of the real panels on a phone, a tablet, a small laptop and anything wider. */
const HEIGHTS: Record<keyof typeof SPANS, string> = {
  headline: "h-[681px] md:h-[396px] lg:h-[377px] xl:h-[336px]",
  overTime: "h-[433px] md:h-[389px] lg:h-[513px] xl:h-[477px]",
  afterHours: "h-[477px] lg:h-[513px] xl:h-[477px]",
  kinds: "h-[581px] md:h-[401px] lg:h-[545px] xl:h-[401px]",
  week: "h-[547px] md:h-[525px] lg:h-auto",
  endings: "h-[545px] md:h-[401px] lg:h-[545px] xl:h-[401px]",
  speed: "h-[390px] md:h-[371px] xl:h-[427px]",
  counted: "h-[684px] md:h-[427px] lg:h-[348px] xl:h-[427px]",
};

/** In the order the panels are read, so that they fall into the same places. */
const ORDER = [
  "headline",
  "overTime",
  "afterHours",
  "kinds",
  "week",
  "endings",
  "speed",
  "counted",
] as const;

export function DashboardBlanks() {
  return (
    <div className={GRID}>
      {ORDER.map((panel) => (
        <Skeleton key={panel} className={cn("rounded-md", SPANS[panel], HEIGHTS[panel])} />
      ))}
    </div>
  );
}
