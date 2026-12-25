import { Download } from "lucide-react";
import { useMemo } from "react";
import { Button } from "@/components/ui";
import { originOf } from "@/lib/data/provenance";
import { factsAbout } from "@/lib/data/quality";
import { SCHEMAS } from "@/lib/data/schema";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { TABLE_IDS } from "@/lib/types";
import { downloadDataset, downloadTable } from "./downloads";
import { ReturnToDemo } from "./return-to-demo";

const HEAD = "pb-1.5 text-left align-bottom text-caption font-medium text-ink-2";
const CELL = "py-3 align-top";

/** What is loaded: every table with its rows, its source and what stands out in it. */
export function TableLedger({ model }: { model: CityModel | null }) {
  const facts = useMemo(() => model && factsAbout(model.dataset, model.geometry), [model]);
  return (
    <>
      {/* On phones a row folds, which would cost the table its meaning without the roles. */}
      <table role="table" className="w-full table-fixed max-md:block">
        <thead role="rowgroup" className="max-md:sr-only">
          <tr role="row" className="border-b border-ink">
            <th role="columnheader" scope="col" className={`${HEAD} w-34`}>
              Table
            </th>
            <th role="columnheader" scope="col" className={`${HEAD} w-14 text-right`}>
              Rows
            </th>
            <th role="columnheader" scope="col" className={`${HEAD} w-54 pl-10`}>
              Where it comes from
            </th>
            <th role="columnheader" scope="col" className={`${HEAD} pl-6`}>
              What is in it
            </th>
            <th role="columnheader" scope="col" className={`${HEAD} w-22`}>
              <span className="sr-only">Download</span>
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" className="max-md:block max-md:border-t max-md:border-ink">
          {TABLE_IDS.map((id) => {
            const { label } = SCHEMAS[id];
            return (
              <tr
                key={id}
                role="row"
                className="border-b max-md:grid max-md:grid-cols-[minmax(0,1fr)_auto_auto] max-md:items-baseline max-md:gap-x-3 max-md:py-2.5"
              >
                <th role="rowheader" scope="row" className={`${CELL} text-left font-medium max-md:p-0`}>
                  {label}
                </th>
                <td role="cell" className={`${CELL} figure text-right max-md:p-0`}>
                  {model ? format.integer(model.dataset[id].length) : null}
                </td>
                <td
                  role="cell"
                  className={`${CELL} pl-10 wrap-anywhere text-ink-2 max-md:order-1 max-md:col-span-full max-md:p-0 max-md:text-caption`}
                >
                  {model ? originOf(id, model.dataset) : null}
                </td>
                <td
                  role="cell"
                  className={`${CELL} h-16 pl-6 text-ink-2 max-md:order-2 max-md:col-span-full max-md:h-auto max-md:min-h-9 max-md:p-0 max-md:text-caption`}
                >
                  {facts?.[id].map((fact) => (
                    <p key={fact}>{fact}</p>
                  ))}
                </td>
                <td role="cell" className="py-2 text-right align-top max-md:p-0">
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={!model}
                    aria-label={`Download ${label.toLowerCase()} as CSV`}
                    onClick={() => model && downloadTable(id, model.dataset)}
                    className="-mr-2.5"
                  >
                    <Download size={13} aria-hidden="true" />
                    CSV
                  </Button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button disabled={!model} onClick={() => model && downloadDataset(model.dataset)}>
          <Download size={14} aria-hidden="true" />
          Download all four as JSON
        </Button>
        {model?.dataset.source.kind === "import" ? <ReturnToDemo dataset={model.dataset} /> : null}
      </div>
    </>
  );
}
