import { fmtDateShort, fmtTime } from "@/lib/sim/clock";
import type { FareCard } from "@/lib/sim/types";
import { clamp } from "../spring";
import { Fall } from "./marks";
import { Fresh, Words } from "./parts";

/** The chart, in points. There is room for one more day than has been seen. */
const W = 240;
const H = 58;
const DAYS_SHOWN = 9;

export function Fare({ card: c }: { card: FareCard }) {
  const booked = c.state === "booked";
  const before = c.history.at(-2) ?? c.price;
  const off = before - c.price;
  return (
    <div className="phone-fare">
      <div className="phone-fare-route">
        <p>
          <b>{c.from}</b>
          <span>{fmtTime(c.depart)}</span>
        </p>
        <Way />
        <p>
          <b>{c.to}</b>
          <span>{fmtTime(c.arrive)}</span>
        </p>
      </div>
      <p className="phone-fare-day">
        <span>{fmtDateShort(c.depart)}</span>
        <span>
          {c.airline} {c.flight}
        </span>
      </p>

      <div className="phone-fare-turn">
        <div className="phone-fare-watch" aria-hidden={booked}>
          <p className="phone-card-line">
            <b className="phone-fare-price">
              <Words>{`$${c.price}`}</Words>
            </b>
            <Fresh right on={c.state === "watching" ? c.target : "down"}>
              {c.state === "watching" ? (
                <span className="phone-card-note">Watching for ${c.target}</span>
              ) : (
                <span className="phone-fare-drop">
                  <Fall size={13} />
                  Down ${off}
                </span>
              )}
            </Fresh>
          </p>
          <Prices history={c.history} target={c.target} />
        </div>

        <div className="phone-fare-pass" aria-hidden={!booked}>
          <dl>
            <div>
              <dt>Seat</dt>
              <dd>{c.seat}</dd>
            </div>
            <div>
              <dt>Confirmation</dt>
              <dd>{c.code}</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>${c.price}</dd>
            </div>
          </dl>
          <Barcode of={`${c.flight}${c.code ?? ""}`} />
        </div>
      </div>
    </div>
  );
}

/** The way there. The plane sets off once there's a seat on it. */
function Way() {
  return (
    <svg viewBox="0 0 108 30" width="108" height="30" aria-hidden="true" focusable="false" className="phone-fare-way">
      <path d="M5 24Q54-6 103 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="0.1 4.4" opacity="0.55" />
      <circle cx="5" cy="24" r="2.6" fill="currentColor" />
      <circle cx="103" cy="24" r="2.6" fill="currentColor" />
      <g className="phone-fare-plane">
        <path
          d="M9.4 0c0-.9-1.3-1.4-2.7-1.4H3L-1.5-8.1c-.2-.3-.5-.4-.8-.4h-1.1L-1.3-1.4h-3.6l-1.6-2.4H-8l1 3.8-1 3.8h1.5l1.6-2.4h3.6l-2.1 7.1h1.1c.3 0 .6-.1.8-.4L3 1.4h3.7C8.1 1.4 9.4.9 9.4 0Z"
          fill="currentColor"
        />
      </g>
    </svg>
  );
}

/** Two weeks of the price, against the one being waited for. */
function Prices({ history, target }: { history: number[]; target: number }) {
  const seen = history.slice(-DAYS_SHOWN);
  // Stays put when the target moves from $340 to $300, so only the news moves.
  const low = Math.floor(Math.min(...seen, target) / 100) * 100 - 12;
  const high = Math.max(...seen) + 6;
  const x = (i: number) => (i / (DAYS_SHOWN - 1)) * W;
  const y = (dollars: number) => clamp(H - ((dollars - low) / (high - low)) * H, 0, H);
  const points = seen.map((p, i) => [x(i), y(p)] as const);
  const at = (i: number) => points[i].map((n) => n.toFixed(1)).join(" ");
  const [endX, endY] = points[points.length - 1];
  const line = y(target);

  return (
    <svg viewBox={`-2 -6 ${W + 12} ${H + 14}`} aria-hidden="true" focusable="false" className="phone-fare-chart">
      <g className="phone-fare-target" style={{ transform: `translateY(${line}px)` }}>
        <path d={`M-2 0H${W + 10}`} stroke="currentColor" strokeWidth="1.3" strokeDasharray="3.4 3.4" />
        <text y={line > 46 ? -5 : 12.5} fill="currentColor">
          ${target}
        </text>
      </g>
      {points.slice(1).map((_, i) => (
        <path key={i} d={`M${at(i)}L${at(i + 1)}`} pathLength={1} className="phone-fare-leg" />
      ))}
      <g className="phone-fare-today" style={{ transform: `translate(${endX}px, ${endY}px)` }}>
        <circle r="6.2" className="phone-fare-today-rim" />
        <circle r="4.2" fill="currentColor" />
      </g>
    </svg>
  );
}

/** Stripes, the same ones every time for the same booking. */
function Barcode({ of }: { of: string }) {
  let seed = 7;
  for (const c of of) seed = (seed * 31 + c.charCodeAt(0)) % 9973;
  const bars: [number, number][] = [];
  for (let x = 0; x < 214; ) {
    seed = (seed * 137 + 41) % 9973;
    const width = 1 + (seed % 3);
    bars.push([x, width]);
    x += width + 1 + (Math.floor(seed / 7) % 3);
  }
  return (
    <svg viewBox="0 0 216 34" aria-hidden="true" focusable="false" className="phone-fare-code" preserveAspectRatio="none">
      {bars.map(([x, width]) => (
        <rect key={x} x={x} width={Math.min(width, 216 - x)} height="34" fill="#0b1420" />
      ))}
    </svg>
  );
}
