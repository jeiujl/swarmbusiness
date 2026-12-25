import { Ban, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { BandGauge, SalesRangeChart, SplitBar } from "@/components/charts";
import { cn, Figures, PanelSection, UseIcon } from "@/components/ui";
import { CONDITION_PHRASES, USES, VIABILITY_LABELS } from "@/lib/catalog";
import { salesCases, type CityModel, type SalesCase } from "@/lib/engine";
import * as format from "@/lib/format";
import type { SimulationFlag, UseSimulation, Vacancy } from "@/lib/types";
import { Competitors } from "./competitors";
import { LandlordOutcome } from "./landlord-outcome";

/** Everything about one business type in this storefront, in the order a tenant would ask. */
export function Focus({
  model,
  vacancy,
  result,
}: {
  model: CityModel;
  vacancy: Vacancy;
  result: UseSimulation;
}) {
  const { use, viability, flags, revenue } = result;
  return (
    <PanelSection
      title={
        <span className="flex items-center gap-2.5">
          <UseIcon use={use} size={18} />
          {USES[use].label}
        </span>
      }
      aside={<span className="text-body text-ink-2">{VIABILITY_LABELS[viability]}</span>}
    >
      <Conditions
        flags={viability === "blocked" ? flags.filter(({ severity }) => severity === "stop") : flags}
      />
      {viability === "blocked" || revenue.base === 0 ? null : (
        <>
          <Visits result={result} />
          <Sales result={result} />
          <Rent result={result} />
          <FitOut vacancy={vacancy} result={result} />
          <Detail title="What it does for the landlord">
            <LandlordOutcome model={model} vacancy={vacancy} result={result} />
          </Detail>
          <Detail title="Closest competitors">
            <Competitors key={use} result={result} />
          </Detail>
        </>
      )}
    </PanelSection>
  );
}

function Detail({
  title,
  figure,
  unit,
  children,
}: {
  title: string;
  /** The one number this part explains. */
  figure?: string;
  unit?: string;
  children: ReactNode;
}) {
  return (
    <div className="mt-6">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h4 className="text-body font-semibold">{title}</h4>
        {figure ? (
          <p className="text-body text-ink-2">
            <span className="text-title font-medium text-ink">
              <Figures>{figure}</Figures>
            </span>{" "}
            {unit}
          </p>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function Conditions({ flags }: { flags: SimulationFlag[] }) {
  if (flags.length === 0) return null;
  return (
    <ul className="mt-3 flex flex-col gap-2">
      {flags.map(({ code, severity, message }) => {
        const Icon = severity === "stop" ? Ban : TriangleAlert;
        return (
          <li key={code} className="flex gap-2 text-body">
            <Icon
              size={15}
              aria-hidden="true"
              className={cn("mt-0.5 shrink-0", severity === "stop" ? "text-danger" : "text-caution")}
            />
            {message}
          </li>
        );
      })}
    </ul>
  );
}

function Visits({ result: { footTraffic, catchment } }: { result: UseSimulation }) {
  const sources = [
    { id: "residents", label: "People who live nearby", value: footTraffic.fromResidents, color: "var(--tone-5)" },
    { id: "workers", label: "People who work nearby", value: footTraffic.fromWorkers, color: "var(--tone-4)" },
    { id: "transit", label: "Transit riders passing by", value: footTraffic.fromTransit, color: "var(--tone-2)" },
  ];
  return (
    <Detail title="Visits" figure={format.integer(footTraffic.total)} unit="a day">
      <SplitBar counted parts={sources} />
      <p className="mt-2.5 text-caption text-ink-2">
        Interest halves every {format.distance(catchment.halfDistanceM)} and ends at{" "}
        {format.distance(catchment.maxDistanceM)}. {format.integer(catchment.households)} households
        live inside that circle.
      </p>
    </Detail>
  );
}

const CASES = [
  { id: "low", label: "Low" },
  { id: "base", label: "Expected" },
  { id: "high", label: "High" },
] as const;

const CASE_ROWS: { label: string; cell: (year: SalesCase) => string }[] = [
  { label: "Sales a year", cell: ({ sales }) => format.money(sales) },
  { label: "Visits a day", cell: ({ visits }) => format.integer(visits) },
  { label: "Rent as a share of sales", cell: ({ rentRatio }) => format.percent(rentRatio, 1) },
  { label: "Payback, months", cell: ({ paybackMonths }) => format.paybackMonths(paybackMonths) },
];

function Sales({ result }: { result: UseSimulation }) {
  const { revenue, leasedSqft } = result;
  const { low, base, high, limitedBy } = revenue;
  const cases = salesCases(result);
  return (
    <Detail title="Sales" figure={format.moneyRange(low, high)} unit="a year">
      <SalesRangeChart
        limits={[
          {
            label: "Demand here supports",
            value: revenue.demandCeiling,
            binding: limitedBy === "demand",
          },
          {
            label: `${format.sqft(leasedSqft)} can sell`,
            value: revenue.spaceCeiling,
            binding: limitedBy === "space",
          },
        ]}
        low={low}
        base={base}
        high={high}
      />
      <table className="mt-4 w-full text-body">
        <caption className="sr-only">A low, an expected and a high year</caption>
        <thead>
          <tr className="border-b border-rule-strong text-micro text-ink-3">
            <th scope="col" className="pb-1 text-left font-normal">
              In a year that is
            </th>
            {CASES.map(({ id, label }) => (
              <th key={id} scope="col" className="pb-1 pl-3 text-right font-normal">
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CASE_ROWS.map(({ label, cell }) => (
            <tr key={label} className="border-b border-rule-soft">
              <th scope="row" className="py-1 text-left font-normal text-ink-2">
                {label}
              </th>
              {CASES.map(({ id }) => (
                <td key={id} className={cn("figure py-1 pl-3 text-right", id === "base" && "font-medium")}>
                  {cell(cases[id])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </Detail>
  );
}

function Rent({ result: { rent, use } }: { result: UseSimulation }) {
  const { plural } = USES[use];
  return (
    <Detail title="Rent" figure={format.percent(rent.ratio, 1)} unit="of sales">
      <BandGauge
        label="Rent as a share of sales"
        value={rent.ratio}
        low={rent.healthyLow}
        high={rent.healthyHigh}
      />
      <p className="mt-1.5 text-caption text-ink-2">
        {format.money(rent.annual)} a year, additional rent included.{" "}
        {plural.charAt(0).toUpperCase() + plural.slice(1)} stay healthy between{" "}
        {format.quantity(rent.healthyLow, "percent")} and{" "}
        {format.quantity(rent.healthyHigh, "percent")}.
      </p>
    </Detail>
  );
}

function FitOut({ vacancy, result }: { vacancy: Vacancy; result: UseSimulation }) {
  const { fitOut, economics } = result;
  const cash = economics.annualCashFlow;
  return (
    <Detail title="Fit-out" figure={format.money(fitOut.total)}>
      <p className="text-body text-ink-2">
        {format.moneyPsf(fitOut.psf)} a square foot, starting from{" "}
        {CONDITION_PHRASES[vacancy.condition]}.{" "}
        {economics.paybackMonths === null
          ? `Costs and rent would run ${format.money(-cash)} a year above sales, so it is never repaid.`
          : `Sales leave ${format.money(cash)} a year after costs and rent, which repays it in ${format
              .payback(economics.paybackMonths)
              .toLowerCase()}.`}
      </p>
    </Detail>
  );
}
