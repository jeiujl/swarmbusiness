import { cn } from "@/components/ui";
import type { BriefLandlord } from "@/lib/report/brief-model";

/** What a lease changes for the owner. */
export function SheetLandlord({ landlord }: { landlord: BriefLandlord }) {
  const { columns, rows } = landlord;
  return (
    <section>
      <h2 className="text-lead leading-5">{landlord.title}</h2>
      {landlord.summary ? <p className="text-caption text-ink-2">{landlord.summary}</p> : null}
      {rows.length > 0 ? <OutcomeTable columns={columns} rows={rows} /> : null}
    </section>
  );
}

function OutcomeTable({ columns, rows }: Pick<BriefLandlord, "columns" | "rows">) {
  return (
    <table className="mt-0.5 w-full border-collapse text-micro leading-(--row)">
      <thead>
        <tr className="border-b border-ink text-ink-2 [&>th]:pb-0.5 [&>th]:pl-3 [&>th]:text-right [&>th]:font-medium">
          <td />
          <th scope="col">{columns.today}</th>
          <th scope="col">{columns.leased}</th>
          <th scope="col">{columns.change}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => (
          <tr key={row.label} className={cn(i > 0 && "border-t border-rule")}>
            <th scope="row" className="text-left font-normal">
              {row.label}
            </th>
            <td className="figure pl-3 text-right">{row.today.text}</td>
            <td className="figure pl-3 text-right">{row.leased.text}</td>
            <td className="figure pl-3 text-right">{row.change.text}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
