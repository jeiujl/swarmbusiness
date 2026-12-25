import { useId, type ReactNode, type SVGProps } from "react";
import { useLate } from "./parts";

/** The drawing, in points. */
const W = 280;
const H = 148;
const CX = W / 2;
const CY = H / 2;

/** Up to this many people share a round table. */
const ROUND = 6;
/** How far the edge of a round table is from its middle, by how many sit at it. */
const RADIUS = [0, 30, 34, 39, 43, 49, 52];
const ANGLES: number[][] = [[], [90], [180, 0], [-90, 30, 150], [-140, -40, 40, 140], [-90, -18, 54, 126, 198], [-120, -60, 0, 60, 120, 180]];
/** One place along the side of a long table, and how deep it is. */
const PLACE = 34;
const DEEP = 64;
/** Where candles stand on a long table: between the places, clear of the plates at the ends. */
const CANDLES: Record<number, number[]> = { 3: [-17, 17], 4: [-34, 34], 5: [-51, 0, 51] };

/** Each place faces the middle: turned about a point on the table, this far from its edge. */
type Seat = { x: number; y: number; turn: number; reach: number };
type Table = { width: number; height: number; seats: Seat[]; candles: number[] };

function lay(party: number): Table {
  if (party <= ROUND) {
    const r = RADIUS[party];
    return { width: r * 2, height: r * 2, seats: ANGLES[party].map((a) => ({ x: CX, y: CY, turn: a - 90, reach: r })), candles: [0] };
  }
  const heads = party % 2 || 2;
  const side = (party - heads) / 2;
  const width = side * PLACE + 34;
  const along = (i: number) => CX + (i - (side - 1) / 2) * PLACE;
  const seats: Seat[] = [];
  for (let i = 0; i < side; i++) {
    seats.push({ x: along(i), y: CY, turn: 180, reach: DEEP / 2 }, { x: along(i), y: CY, turn: 0, reach: DEEP / 2 });
  }
  seats.push({ x: CX, y: CY, turn: 90, reach: width / 2 });
  if (heads === 2) seats.push({ x: CX, y: CY, turn: -90, reach: width / 2 });
  return { width, height: DEEP, seats, candles: CANDLES[side] };
}

/** The same thing at every place, `inset` points in from the edge of the table. */
function Places({ seats, inset, children, ...rest }: { seats: Seat[]; inset: number; children: ReactNode } & SVGProps<SVGGElement>) {
  return (
    <g {...rest}>
      {seats.map((s, i) => (
        <Place key={i} seat={s} inset={inset}>
          {children}
        </Place>
      ))}
    </g>
  );
}

/** One of them. When more people are coming, everyone moves up and the new places are laid. */
function Place({ seat: s, inset, children }: { seat: Seat; inset: number; children: ReactNode }) {
  const late = useLate();
  return (
    <g className="phone-table-seat" style={{ transform: `translate(${s.x}px, ${s.y}px) rotate(${s.turn}deg)` }}>
      <g className="phone-table-seat" style={{ transform: `translateY(${s.reach - inset}px)` }}>
        <g className="phone-table-place" data-new={late || undefined}>
          {children}
        </g>
      </g>
    </g>
  );
}

/** A table seen from above, laid for exactly as many as are coming. The candle is lit once it's booked. */
export function TableTop({ party }: { party: number }) {
  const id = useId();
  const { width, height, seats, candles } = lay(Math.min(12, Math.max(1, party)));
  const round = party <= ROUND;
  const top = { x: CX - width / 2, y: CY - height / 2, width, height, rx: round ? width / 2 : 13, className: "phone-table-top" };

  return (
    <svg className="phone-table" viewBox={`0 0 ${W} ${H}`} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id={`${id}wood`} cx="0.36" cy="0.24" r="0.95">
          <stop offset="0" stopColor="var(--wood-0)" />
          <stop offset="1" stopColor="var(--wood-1)" />
        </radialGradient>
        <radialGradient id={`${id}plate`} cx="0.4" cy="0.32" r="0.8">
          <stop offset="0.45" stopColor="#fff" />
          <stop offset="1" stopColor="#e2dcd2" />
        </radialGradient>
        <radialGradient id={`${id}glow`}>
          <stop offset="0" stopColor="#fff0c4" stopOpacity="0.95" />
          <stop offset="0.14" stopColor="#ffd27d" stopOpacity="0.6" />
          <stop offset="0.45" stopColor="#ffb04d" stopOpacity="0.2" />
          <stop offset="1" stopColor="#ff9a2e" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`${id}dusk`}>
          <stop offset="0.3" stopColor="#7a4a22" stopOpacity="0.5" />
          <stop offset="0.7" stopColor="#38200f" stopOpacity="0.74" />
          <stop offset="1" stopColor="#1f1007" stopOpacity="0.84" />
        </radialGradient>
        <radialGradient id={`${id}night`}>
          <stop offset="0.15" stopColor="#8a4614" stopOpacity="0" />
          <stop offset="0.6" stopColor="#4a250c" stopOpacity="0.26" />
          <stop offset="1" stopColor="#1f1007" stopOpacity="0.5" />
        </radialGradient>
        <linearGradient id={`${id}day`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.34" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#23150a" stopOpacity="0.2" />
        </linearGradient>
        <filter id={`${id}soft`} x="-30%" y="-30%" width="160%" height="160%">
          <feGaussianBlur stdDeviation="4.5" />
        </filter>
        <clipPath id={`${id}top`}>
          <rect {...top} />
        </clipPath>
      </defs>

      <Floor />
      {/* A pale floor goes dark before the table does. */}
      <rect width={W} height={H} fill={`url(#${id}dusk)`} className="phone-table-evening" />

      {/* The window is to the upper left, so every shadow falls the same way, whichever way the chair faces. */}
      <Places seats={seats} inset={0} transform="translate(2.5 4.5)" opacity="0.2">
        <path d="M-12-8h24v18l1 6.8h-26l1-6.8Z" fill="#1c1006" stroke="#1c1006" strokeWidth="2" strokeLinejoin="round" className="phone-table-chair" />
      </Places>
      <Places seats={seats} inset={0}>
        <g className="phone-table-chair">
          <rect x="-12" y="-8" width="24" height="22" rx="7.5" fill="var(--seat-0)" />
          <rect x="-9.6" y="-6" width="19.2" height="16.4" rx="6" fill="var(--seat-1)" />
          <rect x="-13" y="11.4" width="26" height="5.4" rx="2.7" fill="var(--seat-2)" />
          <rect x="-11.5" y="12.1" width="23" height="1.2" rx="0.6" fill="#fff" opacity="0.14" />
        </g>
      </Places>

      <rect {...top} x={top.x + 4} y={top.y + 9} fill="#2a1808" opacity="0.5" filter={`url(#${id}soft)`} />
      <rect {...top} fill={`url(#${id}wood)`} />
      <g clipPath={`url(#${id}top)`} fill="none" stroke="var(--grain)" strokeWidth="1">
        {[-38, -25, -13, 0, 12, 26, 39].map((at, i) => (
          <path key={at} d={`M${top.x - 4} ${CY + at + (i % 2 ? 3 : -2)}q${width * 0.3} ${i % 2 ? -5 : 4} ${width * 0.55} ${i % 3 ? 1 : -2}t${width * 0.6} ${i % 2 ? 3 : -3}`} opacity={i % 2 ? 0.5 : 0.85} />
        ))}
      </g>
      <rect {...top} fill="none" stroke="#fff" strokeOpacity="0.26" strokeWidth="1.2" clipPath={`url(#${id}top)`} />

      <g className="phone-table-laid">
        <Places seats={seats} inset={14.6} transform="translate(1 2)" fill="#2a1808" opacity="0.24">
          <circle r="11.4" />
          <circle cx="9.4" cy="-9.6" r="2.9" />
        </Places>
        <Places seats={seats} inset={14.6}>
          <circle r="11" fill={`url(#${id}plate)`} />
          <circle r="7.6" fill="#fffdfa" stroke="#d4ccbf" strokeWidth="0.7" />
          <g transform="rotate(-14)">
            <rect x="-2.5" y="-7.2" width="5" height="14.4" rx="0.9" fill="var(--linen-0)" />
            <rect x="0.3" y="-7.2" width="2.2" height="14.4" rx="0.9" fill="var(--linen-1)" />
            <rect x="-3" y="-1.1" width="6" height="2.4" rx="0.7" fill="#e8e3da" stroke="#a49c8e" strokeWidth="0.4" />
          </g>
          <g stroke="var(--steel)" strokeLinecap="round" fill="none">
            <path d="M-14.4-5.8v3a1.5 1.5 0 0 0 3 0v-3M-12.9-1.3V6.4" strokeWidth="1" />
            <path d="M13.2 6.4v-6.2c1.3-1.6 1.2-4.3 0-6.2v6.2" strokeWidth="1.2" />
          </g>
          <circle cx="9.4" cy="-9.6" r="2.7" fill="#eaf3f6" fillOpacity="0.62" stroke="#fff" strokeWidth="0.8" />
        </Places>
      </g>

      <rect width={W} height={H} fill={`url(#${id}day)`} className="phone-table-day" />
      {/* The lights go down, then someone lights the candle. */}
      <rect width={W} height={H} fill={`url(#${id}night)`} className="phone-table-evening" />
      {candles.map((at) => (
        <g key={at} transform={`translate(${CX + at} ${CY})`}>
          <g className="phone-table-candle">
            <circle cx="1" cy="1.9" r="5.7" fill="#2a1808" opacity="0.3" />
            <circle r="5.4" fill="#f7efe2" fillOpacity="0.92" stroke="#fff" strokeWidth="0.8" />
            <circle r="3.5" fill="#efe2cb" />
            <circle r="0.8" fill="#4a3826" />
          </g>
          <g className="phone-table-flame">
            <circle r={round ? 74 : 56} fill={`url(#${id}glow)`} />
            <circle r="3.2" fill="#fff3cf" />
            <circle r="1.8" fill="#fff" />
          </g>
        </g>
      ))}
    </svg>
  );
}

/** Oak boards, each a slightly different tone, with the joints staggered. */
function Floor() {
  const board = 24.7;
  return (
    <>
      <rect width={W} height={H} fill="var(--floor)" />
      {[0.05, 0, 0.09, 0.03, 0.11, 0.02].map((tone, i) => (
        <g key={i} fill="var(--board)">
          <rect y={i * board} width={W} height={board} opacity={tone} />
          <rect y={i * board} width={W} height="0.8" opacity="0.2" />
          <rect x={[62, 196, 24, 148, 232, 96][i]} y={i * board} width="0.8" height={board} opacity="0.2" />
          <rect x={[62, 196, 24, 148, 232, 96][i]} y={i * board} width={[78, 60, 92, 70, 48, 84][i]} height={board} opacity="0.045" />
        </g>
      ))}
    </>
  );
}
