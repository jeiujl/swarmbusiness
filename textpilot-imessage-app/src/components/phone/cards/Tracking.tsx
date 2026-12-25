import { fmtRange, fmtTime } from "@/lib/sim/clock";
import type { TrackingCard } from "@/lib/sim/types";
import { Pencil } from "./marks";
import { Fresh, Words } from "./parts";
import { Route } from "./Route";

export function Tracking({ card: c }: { card: TrackingCard }) {
  const title = c.state === "delivered" ? `Delivered${c.deliveredAt ? ` at ${fmtTime(c.deliveredAt)}` : ""}` : `Arriving ${fmtRange(c.window[0], c.window[1])}`;
  return (
    <>
      <Route />
      <div className="phone-card-body">
        <p className="phone-card-title">
          <Words>{title}</Words>
        </p>
        <p className="phone-card-text">{c.item}</p>
        <p className="phone-card-note">
          {c.carrier} {c.number}
        </p>
        <ol className="phone-stops">
          {c.stops.map((s, i) => (
            <li key={i} data-done={s.done}>
              <i aria-hidden="true" />
              <span>
                <Words>{s.label}</Words>
              </span>
              <span className="phone-stops-when">
                <Words right>{s.detail}</Words>
              </span>
            </li>
          ))}
        </ol>
        {c.note && (
          <Fresh on={c.note} className="phone-card-why">
            <Pencil size={13} />
            {c.note}
          </Fresh>
        )}
      </div>
    </>
  );
}
