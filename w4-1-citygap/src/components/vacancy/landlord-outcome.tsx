import { rentLimits, type CityModel } from "@/lib/engine";
import * as format from "@/lib/format";
import type { UseSimulation, Vacancy } from "@/lib/types";

/** Rent and property value while the unit is empty and once this business has leased it. */
export function LandlordOutcome({
  model,
  vacancy,
  result,
}: {
  model: CityModel;
  vacancy: Vacancy;
  result: UseSimulation;
}) {
  const { uplift } = result;
  const { comfortable, highest } = rentLimits(model.assumptions, vacancy, result);
  if (highest <= 0) {
    return (
      <p className="text-body text-ink-2">
        Nothing. This business could not cover the {format.moneyPsf(vacancy.additionalRentPsf)} of
        additional rent, let alone pay any net rent.
      </p>
    );
  }
  const rows = [
    {
      label: "Net rent per sq ft",
      vacant: format.moneyPsf(vacancy.askingRentPsf),
      leased: format.moneyPsf(uplift.achievableRentPsf),
      change: format.percentChange(uplift.rentUplift),
    },
    {
      label: "Property value",
      vacant: format.money(uplift.valueVacant),
      leased: format.money(uplift.valueLeased),
      change: format.moneyChange(uplift.valueUplift),
    },
  ];
  return (
    <>
      <table className="w-full text-body">
        <caption className="sr-only">The property while vacant and with this tenant</caption>
        <thead>
          <tr className="border-b border-rule-strong text-micro text-ink-3">
            <td />
            {["Vacant", "Leased", "Change"].map((heading) => (
              <th key={heading} scope="col" className="pb-1 pl-3 text-right font-normal">
                {heading}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ label, vacant, leased, change }) => (
            <tr key={label} className="border-b border-rule-soft">
              <th scope="row" className="py-1 text-left font-normal text-ink-2">
                {label}
              </th>
              <td className="figure py-1 pl-3 text-right">{vacant}</td>
              <td className="figure py-1 pl-3 text-right">{leased}</td>
              <td className="figure py-1 pl-3 text-right font-medium">{change}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-caption text-ink-2">
        {comfortable > 0
          ? `This tenant could pay up to ${format.moneyPsf(comfortable)} net comfortably, and ${format.moneyPsf(highest)} at a stretch.`
          : `This tenant could pay ${format.moneyPsf(highest)} net at a stretch, but no rent would be comfortable.`}
      </p>
    </>
  );
}
