import { cn, UseIcon } from "@/components/ui";
import * as format from "@/lib/format";
import type { UseId } from "@/lib/types";
import { PLOT } from "./plot";

export interface RentRung {
  use: UseId;
  label: string;
  /** The most this business type could pay, net per square foot. */
  rentPsf: number;
}

/** The most each business type could pay, against the rent being asked. Both are net per square foot. */
export function RentLadder({ rungs, askingPsf }: { rungs: RentRung[]; askingPsf: number }) {
  const axis = Math.max(askingPsf, ...rungs.map((rung) => rung.rentPsf), 1);
  const at = (rent: number) => `${(rent / axis) * 100}%`;
  return (
    <dl className="grid grid-cols-[auto_minmax(0,1fr)_auto] gap-x-3 gap-y-2.5">
      {[null, ...rungs].map((rung) => {
        const rent = rung?.rentPsf ?? askingPsf;
        return (
          <div key={rung?.use ?? "asking"} className="col-span-3 grid grid-cols-subgrid items-center text-body">
            <dt className="flex items-center gap-2">
              {rung ? <UseIcon use={rung.use} size={15} className="text-ink-2" /> : null}
              {rung?.label ?? "Asking rent"}
            </dt>
            <dd className="contents">
              <span aria-hidden="true" className={cn("relative h-3", PLOT)}>
                <span
                  className={cn("block h-full", rung ? "bg-ink" : "border border-ink")}
                  style={{ width: at(rent) }}
                />
                {rung ? (
                  <span
                    className="absolute -top-2.5 -bottom-1 border-l border-dashed border-ink"
                    style={{ left: at(askingPsf) }}
                  />
                ) : null}
              </span>
              <span className="figure text-right">{format.moneyPsf(rent)}</span>
            </dd>
          </div>
        );
      })}
    </dl>
  );
}
