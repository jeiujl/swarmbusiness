import type { ReactNode } from "react";
import { cn } from "@/components/ui";
import type { BriefComparison, BriefUseRow } from "@/lib/report/brief-model";

/** Every business type side by side, best first, with a pencil ring around the winner. */
export function SheetComparison({ comparison }: { comparison: BriefComparison }) {
  const { title, columns, rows, extras, extrasTitle, winnerLabel } = comparison;
  return (
    <section>
      <h2 className="text-lead leading-5">{title}</h2>
      <table className="mt-0.5 hidden w-full border-collapse text-micro leading-(--row) @min-[34rem]:table">
        <thead>
          <tr className="border-b border-ink align-bottom text-ink-2">
            <HeadCell align="left">{columns.use}</HeadCell>
            <HeadCell align="left">{columns.viability}</HeadCell>
            <HeadCell className="w-11.5">{columns.visits}</HeadCell>
            <HeadCell>{columns.sales}</HeadCell>
            <HeadCell className="w-14.25">{columns.unmetWon}</HeadCell>
            <HeadCell className="w-11.5">{columns.rentShare}</HeadCell>
            <HeadCell className="w-14.5">{columns.paybackMonths}</HeadCell>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <TableRow key={row.use} row={row} winnerLabel={winnerLabel} />
          ))}
        </tbody>
        <tbody>
          <tr>
            <th scope="rowgroup" colSpan={7} className="pt-1.5 text-left font-medium text-ink-2">
              {extrasTitle}
            </th>
          </tr>
          {extras.map((row) => (
            <TableRow key={row.use} row={row} winnerLabel={winnerLabel} />
          ))}
        </tbody>
      </table>
      <ul className="mt-1 border-t border-ink @min-[34rem]:hidden">
        {[...rows, ...extras].map((row) => (
          <ListRow key={row.use} row={row} winnerLabel={winnerLabel} />
        ))}
      </ul>
    </section>
  );
}

function HeadCell({
  align = "right",
  className,
  children,
}: {
  align?: "left" | "right";
  className?: string;
  children: ReactNode;
}) {
  return (
    <th
      scope="col"
      className={cn(
        "pb-0.5 leading-3.5 font-medium",
        align === "left" ? "pr-1.5 text-left" : "pl-2.5 text-right",
        className,
      )}
    >
      {children}
    </th>
  );
}

function TableRow({ row, winnerLabel }: { row: BriefUseRow; winnerLabel: string }) {
  return (
    <tr
      className={cn(
        "align-top",
        /* Padding on every cell, because printed tables ignore baseline alignment. */
        row.winner
          ? "relative font-semibold [&>*]:py-1"
          : "border-b border-rule font-normal last:border-b-0",
      )}
    >
      <th scope="row" className="pr-1.5 text-left whitespace-nowrap [font-weight:inherit]">
        {row.label}
        {row.winner ? (
          <>
            <span className="block text-signal-ink">{winnerLabel}</span>
            <PencilRing />
          </>
        ) : null}
      </th>
      <td className="pr-1.5 whitespace-nowrap">{row.viabilityLabel}</td>
      {row.ruledOut ? (
        <td colSpan={5} className="pl-2.5 text-ink-2">
          {row.ruledOut}
        </td>
      ) : (
        <>
          <NumberCell>{row.visits.text}</NumberCell>
          <NumberCell>{row.sales.text}</NumberCell>
          <NumberCell>{row.unmetWon.text}</NumberCell>
          <NumberCell>{row.rentShare.text}</NumberCell>
          <NumberCell>{row.paybackMonths.text}</NumberCell>
        </>
      )}
    </tr>
  );
}

/** Circles its table row the way a planner would, loose at the corner where the stroke closes. */
function PencilRing() {
  return (
    <svg
      viewBox="0 0 1000 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute -inset-x-2 inset-y-0 h-full w-[calc(100%+1rem)] overflow-visible"
    >
      <path
        d="M948 -3C700 -7 250 2 20 6C5 7 2 24 2 50C2 80 6 95 22 97C320 104 690 97 978 94C994 93 999 74 998 48C997 18 990 4 962 2C920 -1 890 0 868 2"
        vectorEffect="non-scaling-stroke"
        className="fill-none stroke-signal"
        strokeWidth="1.75"
        strokeLinecap="round"
      />
    </svg>
  );
}

function NumberCell({ children }: { children: ReactNode }) {
  return <td className="figure pl-2.5 text-right whitespace-nowrap">{children}</td>;
}

function ListRow({ row, winnerLabel }: { row: BriefUseRow; winnerLabel: string }) {
  return (
    <li className="border-b py-2">
      <p className="flex justify-between gap-3 text-body">
        <span className={cn(row.winner && "font-semibold")}>
          {row.label}
          {row.winner ? <span className="ml-2 text-signal-ink">{winnerLabel}</span> : null}
        </span>
        <span className="shrink-0 text-ink-2">{row.viabilityLabel}</span>
      </p>
      <p className="text-caption text-ink-2">{row.line}</p>
    </li>
  );
}
