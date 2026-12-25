/*
 * The small symbols that sit beside a line of text in a card. All drawn on a
 * 16pt square, all decoration: the words next to them say the same thing.
 */

type MarkProps = { size?: number };

const svg = (size: number, art: React.ReactNode, solid = false) => (
  <svg
    viewBox="0 0 16 16"
    width={size}
    height={size}
    aria-hidden="true"
    focusable="false"
    className="phone-mark"
    {...(solid ? { fill: "currentColor" } : { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round" })}
  >
    {art}
  </svg>
);

/** Done. */
export const Tick = ({ size = 16 }: MarkProps) =>
  svg(
    size,
    <>
      <circle cx="8" cy="8" r="8" className="phone-mark-disc" />
      <path d="M4.5 8.4 7 10.9l4.6-5.5" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" pathLength={1} className="phone-mark-tick" />
    </>,
    true,
  );

/** Won't happen. */
export const Off = ({ size = 16 }: MarkProps) =>
  svg(
    size,
    <>
      <circle cx="8" cy="8" r="6.6" />
      <path d="M5 8h6" />
    </>,
  );

/** Time running out: a disc that empties, clockwise, like a kitchen timer. */
export function Hourglass({ left, size = 16 }: MarkProps & { left: number }) {
  return svg(
    size,
    <>
      <circle cx="8" cy="8" r="6.6" opacity="0.28" />
      <circle cx="8" cy="8" r="6.6" pathLength={1} strokeDasharray="1 1" strokeDashoffset={left - 1} transform="rotate(-90 8 8)" className="phone-mark-left" />
    </>,
  );
}

export const Clock = ({ size = 16 }: MarkProps) =>
  svg(
    size,
    <>
      <circle cx="8" cy="8" r="6.6" />
      <path d="M8 4.4V8l2.3 1.6" />
    </>,
  );

/** A text that is written but still in your hands. */
export const Pencil = ({ size = 16 }: MarkProps) =>
  svg(size, <path d="m2.4 13.6.7-3.1 7.6-7.6a1.5 1.5 0 0 1 2.1 0l.3.3a1.5 1.5 0 0 1 0 2.1l-7.6 7.6-3.1.7ZM9.6 4l2.4 2.4" />);

export const Repeats = ({ size = 16 }: MarkProps) =>
  svg(size, <path d="M2.2 7.4V6.6a2.7 2.7 0 0 1 2.7-2.7h7.9M10.6 1.6l2.5 2.3-2.5 2.3M13.8 8.6v.8a2.7 2.7 0 0 1-2.7 2.7H3.2M5.4 14.4l-2.5-2.3 2.5-2.3" />);

export const Bell = ({ size = 16 }: MarkProps) =>
  svg(size, <path d="M8 1.8a4.2 4.2 0 0 0-4.2 4.2c0 3.4-1.5 4.3-1.5 5.3h11.4c0-1-1.5-1.9-1.5-5.3A4.2 4.2 0 0 0 8 1.8ZM6.4 13.6a1.7 1.7 0 0 0 3.2 0" />);

export const Fall = ({ size = 16 }: MarkProps) => svg(size, <path d="M8 3v9.6M4 8.8l4 4 4-4" strokeWidth="1.9" />);
