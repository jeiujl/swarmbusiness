import type { ReactNode } from "react";
import { BrandMark } from "@/components/shell/brand-mark";
import { cn } from "@/components/ui";
import type { BriefFact, BriefModel } from "@/lib/report/brief-model";
import { SheetComparison } from "./sheet-comparison";
import { SheetLandlord } from "./sheet-landlord";
import { SheetNeighborhood } from "./sheet-neighborhood";
import { SheetPaper } from "./sheet-paper";

/**
 * The page a broker prints or sends, laid out like a planning drawing: the argument on the left, and
 * the map, facts and settings in a title-block strip on the right.
 *
 * The two columns appear once the sheet is as wide as the printable part of an A4 page, so a desktop
 * screen shows what comes out of the printer. Backgrounds do not print, so everything here is text,
 * borders and SVG.
 */
export function BriefSheet({ brief, map }: { brief: BriefModel; map: ReactNode }) {
  const { property, verdict, neighborhood, landlord, assumptions, notice } = brief;
  return (
    <SheetPaper label={brief.documentTitle}>
      <Masthead brief={brief} />
      <div
        className={cn(
          "mt-4 flex flex-1 flex-col gap-6 @min-[42rem]:flex-row @min-[42rem]:gap-5",
          /* A note takes three lines of the page, so the table rows close up to make room. */
          brief.issue.note ? "[--row:0.9375rem]" : "[--row:1.0625rem]",
        )}
      >
        <div className="contents @min-[42rem]:flex @min-[42rem]:min-w-0 @min-[42rem]:flex-1 @min-[42rem]:flex-col @min-[42rem]:justify-between @min-[42rem]:gap-3">
          <section className="order-first">
            <h2 className="text-heading leading-[1.625rem]">{verdict.headline}</h2>
            <p className="mt-1.5 text-body leading-[1.1875rem]">{verdict.body}</p>
          </section>
          <SheetComparison comparison={brief.comparison} />
          {neighborhood ? <SheetNeighborhood neighborhood={neighborhood} /> : null}
          {landlord ? <SheetLandlord landlord={landlord} /> : null}
        </div>
        <div className="contents @min-[42rem]:flex @min-[42rem]:w-51 @min-[42rem]:shrink-0 @min-[42rem]:flex-col @min-[42rem]:justify-between @min-[42rem]:gap-2.5">
          <figure className="order-first">
            {map}
            <figcaption className="mt-1 text-micro text-ink-2">{brief.map.caption}</figcaption>
          </figure>
          <FactList title="The storefront" facts={property.facts} remarks={property.remarks} />
          {neighborhood ? <FactList title="The neighborhood" facts={neighborhood.facts} /> : null}
          <FactList title={assumptions.title} facts={assumptions.facts} />
        </div>
      </div>
      <footer className="mt-3 border-t-2 border-ink pt-1 text-micro leading-3.5 text-ink-2">
        <strong className="font-semibold text-ink">{notice.dataset}</strong> {notice.terms}{" "}
        {assumptions.method}
      </footer>
    </SheetPaper>
  );
}

function Masthead({ brief }: { brief: BriefModel }) {
  const { preparedFor, preparedBy, date, note } = brief.issue;
  const issue = [
    { label: "Prepared for", text: preparedFor },
    { label: "Prepared by", text: preparedBy },
    { label: "Date", text: date },
  ].filter((row) => row.text !== null);
  return (
    <header>
      <div className="flex items-baseline justify-between gap-4 border-b-2 border-ink pb-1 font-serif font-semibold">
        <p className="text-lead">{brief.title}</p>
        <p className="flex items-center gap-1.5 text-body">
          <BrandMark size={12} />
          CityGap
        </p>
      </div>
      <div className="mt-2.5 flex flex-col gap-3 @min-[42rem]:flex-row @min-[42rem]:justify-between @min-[42rem]:gap-5">
        <div className="min-w-0">
          <h1 className="text-display">{brief.property.address}</h1>
          <p className="text-body text-ink-2">{brief.property.place}</p>
        </div>
        <dl className="text-micro @min-[42rem]:max-w-80 @min-[42rem]:min-w-51 @min-[42rem]:shrink-0">
          {issue.map((row) => (
            <div key={row.label} className="flex justify-between gap-3 border-b border-rule py-px">
              <dt className="shrink-0 text-ink-2">{row.label}</dt>
              <dd className="text-right font-medium wrap-anywhere">{row.text}</dd>
            </div>
          ))}
        </dl>
      </div>
      {note ? <p className="mt-2 font-serif text-body">{note}</p> : null}
    </header>
  );
}

function FactList({
  title,
  facts,
  remarks,
}: {
  title: string;
  facts: BriefFact[];
  remarks?: string | null;
}) {
  return (
    <section>
      <h2 className="border-b border-ink pb-0.5 text-caption leading-4">{title}</h2>
      <dl className="text-micro leading-(--row)">
        {facts.map((fact) => (
          <div key={fact.label} className="flex justify-between gap-3 border-b border-rule">
            <dt className="shrink-0 text-ink-2">{fact.label}</dt>
            <dd className={cn("text-right", fact.numeric && "figure whitespace-nowrap")}>
              {fact.text}
            </dd>
          </div>
        ))}
      </dl>
      {remarks ? <p className="mt-0.5 text-micro text-ink-2">{remarks}</p> : null}
    </section>
  );
}
