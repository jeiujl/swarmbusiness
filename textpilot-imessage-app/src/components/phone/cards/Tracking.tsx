import { fmtRange, fmtTime } from "@/lib/sim/clock";
import type { TrackingCard } from "@/lib/sim/types";
import { Pencil } from "./marks";
import { Fresh } from "./parts";
import { Route } from "./Route";

export function Tracking({ card: c }: { card: TrackingCard }) {
  const title = c.state === "delivered" ? `Delivered${c.deliveredAt ? ` at ${fmtTime(c.deliveredAt)}` : ""}` : `Arriving ${fmtRange(c.window[0], c.window[1])}`;
  return (
    <>
      <Route />
      <div className="phone-card-body">
        <p className="phone-card-title">
          <Fresh on={title}>{title}</Fresh>
        </p>
        <p className="phone-card-text">{c.item}</p>
        <p className="phone-card-note">
          {c.carrier} {c.number}
        </p>
        <ol className="phone-stops">
          {c.stops.map((s, i) => (
            <li key={i} data-done={s.done}>
              <i aria-hidden="true" />
              <Fresh on={s.label}>{s.label}</Fresh>
              <Fresh on={s.detail} className="phone-stops-when">
                {s.detail}
              </Fresh>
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
