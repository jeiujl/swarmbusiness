"use client";

import clsx from "clsx";
import { ChartFrame, RangeChart } from "@/components/charts";
import { Button } from "@/components/ui";
import { moneyWhole } from "@/lib/format";
import { calculate, rounded, type RoiInputs } from "@/lib/roi";
import { breakEvens, swingRows } from "@/lib/roi-case";
import { FIELDS, inside } from "@/lib/roi-fields";
import { NOT_COUNTED } from "@/lib/roi-workings";
import { Section } from "./section";

const hundred = (value: number) => moneyWhole(Math.round(value / 100) * 100);

/** Side by side once the table on the left has room for its headings on one line. */
const LAYOUT = "grid items-start gap-x-14 gap-y-10 @3xl:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]";

function goToPrice() {
  const field = document.querySelector<HTMLElement>("[data-roi-price]");
  field?.scrollIntoView({ block: "center" });
  field?.focus({ preventScroll: true });
}

/** How bad each number can get, alone, before the year stops paying for itself. */
function HowWrong({ inputs }: { inputs: RoiInputs }) {
  if (!inputs.monthlyPrice) {
    return (
      <div className="flex flex-col items-start gap-4">
        <p className="max-w-[52ch] text-body text-pretty text-ink-2">
          Enter what OrderDesk would cost you a month and this lists how wrong each number could be before
          the year stops paying for itself.
        </p>
        <Button onClick={goToPrice}>Enter a price</Button>
      </div>
    );
  }
  const monthly = `${moneyWhole(inputs.monthlyPrice)} a month`;
  const spare = breakEvens(inputs);
  if (!spare) {
    return (
      <p className="max-w-[52ch] text-body text-pretty text-ink-2">
        At {monthly} the year does not pay for itself with these numbers, so there is nothing to spare on any
        of them. The chart shows which ones would have to be better.
      </p>
    );
  }
  return (
    <div>
      <p className="max-w-[52ch] text-body text-pretty text-ink-2">
        At {monthly}, any one of these could be this far off, with the rest as entered, and the year would
        still break even.
      </p>
      {spare.rows.length > 0 ? (
        <table className="mt-4 w-full border-collapse text-body">
          <thead>
            <tr className="text-small text-ink-2">
              <th scope="col" className="py-2 text-left font-normal">
                Number
              </th>
              <th scope="col" className="py-2 pl-4 text-right font-normal">
                As entered
              </th>
              <th scope="col" className="py-2 pl-4 text-right font-normal">
                Breaks even at
              </th>
            </tr>
          </thead>
          <tbody>
            {spare.rows.map(({ id, label, entered, at }) => (
              <tr key={id} className="border-t border-line last:border-b">
                <th scope="row" className="py-2.5 text-left font-medium">
                  {label}
                </th>
                <td className="py-2.5 pl-4 text-right text-ink-2">{entered}</td>
                <td className="py-2.5 pl-4 text-right font-medium">{at}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
      {spare.never.length > 0 ? (
        <p className="pt-3 text-small text-pretty text-ink-2">
          The year still pays however wrong any one of these is: {spare.never.map((id) => inside(FIELDS[id].label)).join(", ")}.
        </p>
      ) : null}
    </div>
  );
}

function NotCounted() {
  const groups = [
    { effect: "down", label: "Would make it smaller" },
    { effect: "up", label: "Would make it bigger" },
  ] as const;
  return (
    <div className={clsx(LAYOUT, "mt-12 gap-y-6")}>
      <div>
        <h3 className="text-body font-medium">What we did not count</h3>
        <p className="mt-0.5 max-w-[52ch] text-small text-pretty text-ink-2">
          Left out because we could not put an honest number on it. Most of it would make the total smaller.
        </p>
      </div>
      <dl className="flex flex-col gap-6 text-body">
        {groups.map(({ effect, label }) => (
          <div key={effect} className="border-t border-line pt-3">
            <dt className="text-small text-ink-2">{label}</dt>
            {NOT_COUNTED.filter((item) => item.effect === effect).map(({ text }) => (
              <dd key={text} className="mt-2 max-w-[72ch] text-pretty">
                {text}
              </dd>
            ))}
          </div>
        ))}
      </dl>
    </div>
  );
}

export function BreakEven({ inputs }: { inputs: RoiInputs }) {
  const { total } = rounded(calculate(inputs));
  const swings = swingRows(inputs);
  return (
    <Section
      title="What would have to be true"
      lead="Nobody gets twelve numbers right. This is which ones are worth getting right, and how far off they can be."
    >
      <div className={LAYOUT}>
        <HowWrong inputs={inputs} />
        <ChartFrame
          title="Which number matters most"
          note="Each number moved a quarter down and a quarter up, one at a time. Get the top ones right first."
          table={{
            head: ["Number", "Moved from", "A quarter lower", "A quarter higher"],
            rows: swings.map((swing) => [swing.label, swing.moved, hundred(swing.lower), hundred(swing.higher)]),
          }}
        >
          <RangeChart
            label="How far each number moves the total"
            base={total}
            baseLabel={`The upright line is where the total stands now, ${moneyWhole(total)} a year.`}
            lowerName="A quarter lower"
            higherName="A quarter higher"
            format={hundred}
            ranges={swings.map(({ id, label, moved, lower, higher }) => ({ id, label, note: moved, lower, higher }))}
          />
        </ChartFrame>
      </div>
      <NotCounted />
    </Section>
  );
}
