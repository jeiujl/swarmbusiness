import { Fragment, type ReactNode } from "react";
import { cn } from "@/components/ui";
import type { BriefCategoryRow, BriefNeighborhood } from "@/lib/report/brief-model";

/** Yearly spending by category on one dollar scale: what stays, what a new shop could win, the rest. */
export function SheetNeighborhood({ neighborhood }: { neighborhood: BriefNeighborhood }) {
  const { title, character, columns, categories } = neighborhood;
  return (
    <section>
      <h2 className="text-lead leading-5">{title}</h2>
      {character ? <p className="text-caption text-ink-2">{character}</p> : null}
      <table className="mt-0.5 w-full border-collapse text-micro leading-(--row)">
        <thead>
          <tr className="border-b border-ink text-ink-2">
            <HeadCell className="pr-1 text-left">{columns.category}</HeadCell>
            <td className="hidden w-full @min-[34rem]:table-cell" />
            <HeadCell>{columns.demand}</HeadCell>
            <HeadCell>
              <Swatch className="text-ink" />
              {columns.captured}
            </HeadCell>
            <HeadCell>
              <Swatch className="text-signal" />
              {columns.winnable}
            </HeadCell>
            <HeadCell>{columns.leaves}</HeadCell>
          </tr>
        </thead>
        <tbody>
          {categories.map((row) => (
            <Fragment key={row.category}>
              <tr className={cn(row.featured && "font-semibold")}>
                <th scope="row" className="pr-2 text-left whitespace-nowrap [font-weight:inherit]">
                  {row.label}
                </th>
                <td className="hidden align-middle @min-[34rem]:table-cell">
                  <DemandBar bar={row.bar} />
                </td>
                <NumberCell>{row.demand.text}</NumberCell>
                <NumberCell>{row.captured.text}</NumberCell>
                <NumberCell>{row.winnable.text}</NumberCell>
                <NumberCell>{row.leaves.text}</NumberCell>
              </tr>
              {/* Beside the figures there is no room for the bar on a phone, so it gets its own line. */}
              <tr aria-hidden="true" className="@min-[34rem]:hidden">
                <td colSpan={5} className="pb-1.5">
                  <DemandBar bar={row.bar} />
                </td>
              </tr>
            </Fragment>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function HeadCell({ className, children }: { className?: string; children: ReactNode }) {
  return (
    <th
      scope="col"
      className={cn(
        "pb-0.5 font-medium whitespace-nowrap",
        className ?? "pl-2 text-right @min-[22rem]:pl-2.5",
      )}
    >
      {children}
    </th>
  );
}

function NumberCell({ children }: { children: ReactNode }) {
  return <td className="figure pl-2 text-right @min-[22rem]:pl-2.5">{children}</td>;
}

function Swatch({ className }: { className: string }) {
  return (
    <svg width="7" height="7" aria-hidden="true" className={cn("mr-1 inline-block", className)}>
      <rect width="7" height="7" fill="currentColor" />
    </svg>
  );
}

/** Demand is the outline. The figures beside it say the same, so it is hidden from screen readers. */
function DemandBar({ bar }: { bar: BriefCategoryRow["bar"] }) {
  const within = (part: number) => (bar.demand > 0 ? `${(part / bar.demand) * 100}%` : "0%");
  return (
    <svg
      width={`${bar.demand * 100}%`}
      height="10"
      aria-hidden="true"
      className="block overflow-visible"
    >
      <rect width={within(bar.captured)} height="10" className="fill-ink" />
      <rect
        x={within(bar.captured)}
        width={within(bar.winnable)}
        height="10"
        className="fill-signal"
      />
      <rect width="100%" height="10" className="fill-none stroke-ink" />
    </svg>
  );
}
