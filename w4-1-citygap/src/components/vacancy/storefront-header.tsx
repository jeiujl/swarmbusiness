"use client";

import { Bookmark, FileText } from "lucide-react";
import { ButtonLink, cn, Figures, IconButton, PanelHeader } from "@/components/ui";
import { CONDITION_LABELS, FRONTAGE_LABELS } from "@/lib/catalog";
import type { CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import { useUiStore } from "@/lib/state";
import type { Vacancy } from "@/lib/types";

export function StorefrontHeader({ model, vacancy }: { model: CityModel; vacancy: Vacancy }) {
  const selectVacancy = useUiStore((state) => state.selectVacancy);
  return (
    <>
      <PanelHeader
        title={vacancy.unit ? `${vacancy.address}, ${vacancy.unit}` : vacancy.address}
        actions={<SaveButton vacancyId={vacancy.id} />}
        closeLabel="Close storefront"
        onClose={() => selectVacancy(null)}
      />
      <div className="px-4 pb-5 @lg:px-5">
        <div className="flex items-center justify-between gap-x-4">
          <Place model={model} neighborhoodId={vacancy.neighborhoodId} />
          <ButtonLink href={`/brief/${vacancy.id}`} variant="primary">
            <FileText size={15} aria-hidden="true" />
            Open brief
          </ButtonLink>
        </div>
        <KeyFigures vacancy={vacancy} />
        <Facts vacancy={vacancy} />
      </div>
    </>
  );
}

function SaveButton({ vacancyId }: { vacancyId: string }) {
  const saved = useUiStore((state) => state.shortlist.includes(vacancyId));
  const toggleShortlist = useUiStore((state) => state.toggleShortlist);
  return (
    <IconButton label="Save to shortlist" pressed={saved} onClick={() => toggleShortlist(vacancyId)}>
      <Bookmark size={17} aria-hidden="true" className={cn(saved && "fill-current")} />
    </IconButton>
  );
}

function Place({ model, neighborhoodId }: { model: CityModel; neighborhoodId: string }) {
  const selectNeighborhood = useUiStore((state) => state.selectNeighborhood);
  const area = model.neighborhoodById.get(neighborhoodId);
  if (!area) return <p className="text-body text-ink-2">Outside the neighborhoods in this data</p>;
  const { rank } = model.neighborhoods[area.id];
  return (
    <p className="text-body text-ink-2">
      <button
        type="button"
        onClick={() => selectNeighborhood(area.id)}
        className="rounded-xs text-left font-medium text-ink underline decoration-rule-strong underline-offset-3 hover:decoration-ink"
      >
        {area.name}
      </button>
      , {format.ordinal(rank)} of {format.integer(model.ranking.length)} for opportunity
    </p>
  );
}

function KeyFigures({ vacancy }: { vacancy: Vacancy }) {
  const figures = [
    { label: "Size", value: format.sqft(vacancy.sqft) },
    { label: "Asking rent", per: "per sq ft", value: format.moneyPsf(vacancy.askingRentPsf) },
    { label: "Additional rent", per: "per sq ft", value: format.moneyPsf(vacancy.additionalRentPsf) },
    { label: "Vacant", value: format.days(vacancy.daysVacant) },
  ];
  return (
    <dl className="mt-3 grid grid-cols-[repeat(4,auto)] items-end justify-between gap-x-3 border-y border-rule-soft py-2">
      {figures.map(({ label, per, value }) => (
        <div key={label}>
          <dt className="text-micro text-ink-3">
            {label} {per ? <span className="block @md:inline">{per}</span> : null}
          </dt>
          <dd className="text-lead">
            <Figures>{value}</Figures>
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Facts({ vacancy }: { vacancy: Vacancy }) {
  const { frontageType, frontageFt, condition, previousUse, zoning } = vacancy;
  const frontage = FRONTAGE_LABELS[frontageType];
  const facts = [
    {
      label: "Frontage",
      value: frontageFt ? `${frontage}, ${format.integer(frontageFt)} ft` : frontage,
    },
    { label: "Condition", value: CONDITION_LABELS[condition] },
    ...(previousUse ? [{ label: "Last use", value: previousUse }] : []),
    { label: "Zoning", value: zoning.code },
  ];
  return (
    <dl className="mt-2.5 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 text-caption @min-[24.5rem]:grid-cols-[auto_minmax(0,1fr)_auto_minmax(0,1fr)]">
      {facts.map(({ label, value }) => (
        <div key={label} className="col-span-2 grid grid-cols-subgrid">
          <dt className="text-ink-3">{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
      <div className="col-span-full grid grid-cols-subgrid">
        <dt className="text-ink-3">Transit</dt>
        <dd className="col-start-2 -col-end-1">{transit(vacancy)}</dd>
      </div>
    </dl>
  );
}

const SERVICE = { rail: "line", streetcar: "streetcar", bus: "bus", none: "" } as const;

/** "Dundas St West and Pacific Ave, bus 40, 70 m away" */
function transit({ nearestTransit: stop }: Vacancy): string {
  if (stop.mode === "none") return "None nearby";
  const service = stop.lines.length > 0 ? `${SERVICE[stop.mode]} ${format.list(stop.lines)}, ` : "";
  return `${stop.name}, ${service}${format.distance(stop.distanceM)} away`;
}
