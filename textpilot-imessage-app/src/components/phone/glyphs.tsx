import type { SVGProps } from "react";
import type { ScenarioId } from "@/lib/sim/types";

/*
 * The symbols iOS uses in Messages, drawn at their point size. They inherit
 * the text colour, and they are always decoration: whatever holds one carries
 * the label.
 */

type GlyphProps = Omit<SVGProps<SVGSVGElement>, "viewBox" | "width" | "height"> & {
  /** Scales the drawn size. 1 is the size it has in Messages. */
  scale?: number;
};

const glyph =
  (width: number, height: number, art: React.ReactNode, base: SVGProps<SVGSVGElement> = {}) =>
  function Glyph({ scale = 1, ...rest }: GlyphProps) {
    return (
      <svg
        viewBox={`0 0 ${width} ${height}`}
        width={width * scale}
        height={height * scale}
        fill="none"
        aria-hidden="true"
        focusable="false"
        style={{ display: "block", flexShrink: 0 }}
        {...base}
        {...rest}
      >
        {art}
      </svg>
    );
  };

/** Outline symbols: one stroke weight, round ends. */
const line = (width: number, height: number, weight: number, art: React.ReactNode) =>
  glyph(width, height, art, { stroke: "currentColor", strokeWidth: weight, strokeLinecap: "round", strokeLinejoin: "round" });

/* -------------------------------------------------------------- status bar */

export const Signal = glyph(
  19.2,
  12.3,
  <g fill="currentColor">
    <rect x="0" y="8.1" width="3.2" height="4.2" rx="1" />
    <rect x="5.3" y="5.7" width="3.2" height="6.6" rx="1" />
    <rect x="10.7" y="2.9" width="3.2" height="9.4" rx="1" />
    <rect x="16" y="0" width="3.2" height="12.3" rx="1" />
  </g>,
);

export const Wifi = glyph(
  17.2,
  12.4,
  <g fill="currentColor" stroke="currentColor" strokeWidth="0.7" strokeLinejoin="round">
    <path d="M8.6 2.83c2.4 0 4.58.92 6.21 2.45l1.62-1.67A11.4 11.4 0 0 0 8.6.45 11.4 11.4 0 0 0 .77 3.61l1.62 1.67A9.05 9.05 0 0 1 8.6 2.83Z" transform="translate(0 -0.05)" />
    <path d="M8.6 6.75c1.3 0 2.5.5 3.4 1.33l1.62-1.68A7.3 7.3 0 0 0 8.6 4.4c-1.94 0-3.7.76-5.02 2l1.62 1.68a5 5 0 0 1 3.4-1.33Z" />
    <path d="M8.6 8.4c-.83 0-1.6.32-2.17.85L8.6 11.5l2.17-2.25A3.18 3.18 0 0 0 8.6 8.4Z" />
  </g>,
);

export const Battery = glyph(
  27.4,
  13,
  <>
    <rect x="0.5" y="0.5" width="24" height="12" rx="3.8" stroke="currentColor" strokeOpacity="0.38" />
    <path d="M26 4.5v4c.85-.35 1.4-1.13 1.4-2s-.55-1.65-1.4-2Z" fill="currentColor" fillOpacity="0.42" />
    <rect x="2" y="2" width="21" height="9" rx="2.5" fill="currentColor" />
  </>,
);

/* ------------------------------------------------------------------ header */

export const Back = line(11.4, 19.6, 2.35, <path d="M10 1.3 1.6 9.8 10 18.3" />);

export const Video = line(
  26,
  17.6,
  1.75,
  <>
    <rect x="0.95" y="0.95" width="17.3" height="15.7" rx="4.1" />
    <path d="M20.6 7.1l3.1-3.35c.5-.54 1.35-.2 1.35.5v9.1c0 .7-.85 1.04-1.35.5l-3.1-3.35" />
  </>,
);

export const Disclose = line(5.4, 10.6, 1.7, <path d="M.95.95 4.4 5.3.95 9.65" />);

/* ---------------------------------------------------------------- composer */

export const Plus = line(16, 16, 2.1, <path d="M8 1.05v13.9M1.05 8h13.9" />);

export const Mic = line(
  13.4,
  19,
  1.55,
  <>
    <rect x="3.6" y="0.8" width="6.2" height="10.9" rx="3.1" />
    <path d="M.8 8.4v.75a5.9 5.9 0 0 0 11.8 0V8.4M6.7 15.05v3.1M3.3 18.2h6.8" />
  </>,
);

export const Up = line(14.4, 16.6, 2.5, <path d="M7.2 15.2V1.7M1.35 7.4 7.2 1.5l5.85 5.9" />);

export const Down = line(13.6, 8, 2.2, <path d="M1.2 1.2 6.8 6.7l5.6-5.5" />);

export const Close = line(14, 14, 2, <path d="M1.2 1.2l11.6 11.6M12.8 1.2 1.2 12.8" />);

/* ---------------------------------------------------------------- keyboard */

const SHIFT = "M10.6 1.45a1.2 1.2 0 0 1 1.8 0l8.9 9.75c.6.66.13 1.7-.76 1.7H17v4.7c0 .72-.58 1.3-1.3 1.3H7.3c-.72 0-1.3-.58-1.3-1.3v-4.7H2.46c-.9 0-1.36-1.04-.76-1.7l8.9-9.75Z";
export const Shift = line(23, 20, 1.6, <path d={SHIFT} />);
export const ShiftOn = glyph(23, 20, <path d={SHIFT} fill="currentColor" />);

export const Delete = line(
  23.4,
  18.6,
  1.65,
  <>
    <path d="M8.1.95h11.2a3.1 3.1 0 0 1 3.1 3.1v10.5a3.1 3.1 0 0 1-3.1 3.1H8.1c-.86 0-1.68-.36-2.27-.99L1.5 10.9a2.3 2.3 0 0 1 0-3.2l4.33-5.76A3.1 3.1 0 0 1 8.1.95Z" />
    <path d="m10.9 6.1 6.4 6.4M17.3 6.1l-6.4 6.4" />
  </>,
);

export const Return = line(20, 16.4, 1.7, <path d="M10.6 1h5.3A3.1 3.1 0 0 1 19 4.1v3.6a3.1 3.1 0 0 1-3.1 3.1H1.3M6.4 5.9 1.2 10.8l5.2 4.7" />);

export const Smiley = line(
  24,
  24,
  1.75,
  <>
    <circle cx="12" cy="12" r="11" />
    <g fill="currentColor" stroke="none">
      <ellipse cx="8.4" cy="9.1" rx="1.25" ry="1.75" />
      <ellipse cx="15.6" cy="9.1" rx="1.25" ry="1.75" />
    </g>
    <path d="M5.9 13.5h12.2c.2 3.3-2.6 5.8-6.1 5.8s-6.3-2.5-6.1-5.8Z" />
    <path d="M7.2 16.1h9.6" strokeWidth="1.2" />
  </>,
);

/* ------------------------------------------------------- menus and sheets */

export const Copy = line(
  17,
  20,
  1.55,
  <>
    <path d="M5.4 4.5V3.1C5.4 1.8 6.3.9 7.6.9h3.9l4.6 4.7v7c0 1.3-.9 2.2-2.2 2.2h-2.1" />
    <path d="M11.3 1.1v3.1c0 1 .6 1.6 1.6 1.6h3" />
    <path d="M3.1 4.6h4.2l4.4 4.6v7.7c0 1.3-.9 2.2-2.2 2.2H3.1c-1.3 0-2.2-.9-2.2-2.2V6.8c0-1.3.9-2.2 2.2-2.2Z" />
  </>,
);

export const Share = line(
  17.6,
  22,
  1.65,
  <>
    <path d="M5.6 7.7H4A3.1 3.1 0 0 0 .9 10.8v7A3.1 3.1 0 0 0 4 20.9h9.6a3.1 3.1 0 0 0 3.1-3.1v-7a3.1 3.1 0 0 0-3.1-3.1H12" />
    <path d="M8.8 13.6V1.3M5.3 4.6l3.5-3.5 3.5 3.5" />
  </>,
);

export const Memory = line(
  21,
  20,
  1.6,
  <>
    <path d="M4.2 18.9V2.9c0-1.1.9-2 2-2h8.6c1.1 0 2 .9 2 2v16L10.5 14l-6.3 4.9Z" />
  </>,
);

export const PersonAdd = line(
  23,
  20,
  1.65,
  <>
    <circle cx="8.6" cy="5.4" r="4.4" />
    <path d="M1 18.3c.4-4 3.6-6 7.6-6 1.7 0 3.3.4 4.6 1.1M18 11.6v7.4M14.3 15.3h7.4" />
  </>,
);

export const Restart = line(20, 20, 1.65, <path d="M2.4 10.4a7.9 7.9 0 1 0 2.7-6M5.5.9v4h4" />);

export const Check = line(13, 10.4, 2.1, <path d="M1.2 5.5 4.8 9 11.8 1.3" />);

/* ------------------------------------------------------ the six scenarios */

const dinner = (
  <>
    <path d="M4.1 2v5.2a2.9 2.9 0 0 0 5.8 0V2M7 2v18M16.4 20v-7M16.4 13h-2.6V7.4c0-2.9 1.1-4.8 2.6-5.4v11Z" />
  </>
);
const flight = (
  <path
    d="M20.4 11c0-.9-1.4-1.5-2.9-1.5h-4L8.6 2.2c-.2-.3-.5-.4-.8-.4H6.6l2.3 7.7H5L3.2 7.2H1.6L2.7 11l-1.1 3.8h1.6L5 12.5h3.9l-2.3 7.7h1.2c.3 0 .6-.1.8-.4l4.9-7.3h4c1.5 0 2.9-.6 2.9-1.5Z"
    fill="currentColor"
    strokeWidth="0.8"
  />
);
const receipt = (
  <>
    <path d="M4 2.2 6 3.6l2.5-1.7L11 3.6l2.5-1.7L16 3.6l2-1.4v17.6l-2-1.4-2.5 1.7L11 18.4l-2.5 1.7L6 18.4l-2 1.4V2.2Z" />
    <path d="M7.6 8h6.8M7.6 12h4.4" />
  </>
);
const briefing = (
  <>
    <circle cx="11" cy="11" r="4.3" />
    <path d="M11 1.4v1.8M11 18.8v1.8M1.4 11h1.8M18.8 11h1.8M4.2 4.2l1.3 1.3M16.5 16.5l1.3 1.3M17.8 4.2l-1.3 1.3M5.5 16.5l-1.3 1.3" />
  </>
);
const parcel = (
  <>
    <path d="M11 1.6 19.4 6v10L11 20.4 2.6 16V6L11 1.6Z" />
    <path d="M2.8 6.1 11 10.4l8.2-4.3M11 10.4v9.8M6.7 3.9l8.3 4.3" />
  </>
);
const call = (
  <path d="M7.3 2.6 9 6.4c.3.7.1 1.4-.4 1.9L7 9.9c.9 2 3 4.2 5.1 5.1l1.6-1.6c.5-.5 1.2-.7 1.9-.4l3.8 1.7c.7.3 1 1 .9 1.7-.4 2.2-1.8 3.7-4 3.7C9.1 20.1 1.9 12.9 1.9 5.7c0-2.2 1.5-3.6 3.7-4 .7-.1 1.4.2 1.7.9Z" />
);

const SCENARIO_ART: Record<ScenarioId, React.ReactNode> = { dinner, flight, receipt, briefing, package: parcel, call };

export function ScenarioGlyph({ id, size = 22 }: { id: ScenarioId; size?: number }) {
  return (
    <svg
      viewBox="0 0 22 22"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      style={{ display: "block", flexShrink: 0 }}
    >
      {SCENARIO_ART[id]}
    </svg>
  );
}
