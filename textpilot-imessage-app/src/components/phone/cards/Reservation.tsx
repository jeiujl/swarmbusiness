import { fmtDay, fmtTime, MINUTE } from "@/lib/sim/clock";
import type { ReservationCard, SimTime } from "@/lib/sim/types";
import { Memory } from "../glyphs";
import { clamp } from "../spring";
import { Hourglass, Off, Tick } from "./marks";
import { Foot, Fresh, type Standing } from "./parts";
import { TableTop } from "./TableTop";

/** Restaurants hold a table for half an hour. */
const HOLD = 30 * MINUTE;

function standing({ state, heldUntil = 0 }: ReservationCard, now: SimTime): Standing {
  if (state === "booked") return { tone: "good", mark: <Tick />, text: "Booked" };
  if (state === "released") return { tone: "off", mark: <Off />, text: "Let go" };
  const left = heldUntil - now;
  return { tone: "wait", mark: <Hourglass left={clamp(left / HOLD, 0, 1)} />, text: left > 0 ? `Holding until ${fmtTime(heldUntil)}` : "Holding" };
}

export function Reservation({ card: c, now }: { card: ReservationCard; now: SimTime }) {
  const when = `${fmtDay(c.start, now)} at ${fmtTime(c.start)}, table for ${c.party}`;
  return (
    <>
      <TableTop party={c.party} />
      <div className="phone-card-body">
        <p className="phone-card-line">
          <b className="phone-card-title">{c.place}</b>
          <span className="phone-card-note">${c.price} each</span>
        </p>
        <p className="phone-card-text">
          <Fresh on={when}>{when}</Fresh>
        </p>
        <p className="phone-card-note">
          {c.detail}, {c.area}
        </p>
        {c.why && (
          <p className="phone-card-why">
            <Memory scale={0.62} />
            {c.why}
          </p>
        )}
      </div>
      <Foot {...standing(c, now)} />
    </>
  );
}
